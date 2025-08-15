import { ref, reactive, computed } from 'vue'
import { 
  S3Client, 
  PutObjectCommand, 
  HeadObjectCommand, 
  CreateBucketCommand, 
  HeadBucketCommand, 
  DeleteObjectCommand, 
  GetObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  ListPartsCommand
} from '@aws-sdk/client-s3'
import CryptoJS from 'crypto-js'

/**
 * MinIO 大文件分片上传与断点续传 Composable
 * 
 * 功能特性：
 * 1. 大文件分片上传 - 将大文件分割成小块并行上传
 * 2. 断点续传 - 支持暂停后继续上传，页面刷新后恢复上传
 * 3. 进度追踪 - 实时显示上传进度和状态
 * 4. 错误处理 - 自动重试失败的分片
 */
export function useMinioUploader() {
  // ===== 响应式状态管理 =====
  
  // MinIO 客户端配置
  const config = reactive({
    endpoint: '192.168.0.230',
    port: 59000,
    useSSL: false,
    accessKey: 'nLYaGutE9MfPpo6scvmK',
    secretKey: 'LEacE0lEv58A1zgDvGc0kEyUSd8u5yo9dtI36DEF',
    bucket: 'for-test-1',
    region: 'cn-southeast-ap-1' // MinIO区域配置
  })

  // 上传配置
  const uploadConfig = reactive({
    chunkSize: 5 * 1024 * 1024, // 默认5MB每片
    maxConcurrent: 3, // 最大并发上传数
    maxRetries: 3, // 最大重试次数
  })

  // 当前上传状态
  const uploadState = reactive({
    file: null,
    status: 'idle', // idle, uploading, paused, completed, error
    progress: 0,
    uploadedSize: 0,
    totalSize: 0,
    chunks: [],
    uploadedChunks: new Set(),
    failedChunks: new Set(),
    activeUploads: new Map(),
    error: null,
    startTime: null,
    endTime: null,
    // Multipart Upload 相关状态
    uploadId: null,
    uploadedParts: new Map(), // 存储已上传的part信息
    useMultipartUpload: true // 是否使用Multipart Upload
  })

  // S3 客户端实例
  let s3Client = null

  // ===== 计算属性 =====
  
  const isUploading = computed(() => uploadState.status === 'uploading')
  const isPaused = computed(() => uploadState.status === 'paused')
  const isCompleted = computed(() => uploadState.status === 'completed')
  const isError = computed(() => uploadState.status === 'error')
  const canPause = computed(() => isUploading.value)
  const canResume = computed(() => isPaused.value || isError.value)
  const canStart = computed(() => uploadState.status === 'idle' && uploadState.file)

  // 上传速度计算
  const uploadSpeed = computed(() => {
    if (!uploadState.startTime || uploadState.uploadedSize === 0) return 0
    const duration = (Date.now() - uploadState.startTime) / 1000
    return uploadState.uploadedSize / duration // bytes per second
  })

  // 剩余时间计算
  const remainingTime = computed(() => {
    if (uploadSpeed.value === 0) return 0
    const remainingSize = uploadState.totalSize - uploadState.uploadedSize
    return remainingSize / uploadSpeed.value // seconds
  })

  // ===== 核心功能函数 =====

  /**
   * 初始化 S3 客户端
   */
  function initS3Client() {
    try {
      const endpoint = config.useSSL ? `https://${config.endpoint}:${config.port}` : `http://${config.endpoint}:${config.port}`
      
      s3Client = new S3Client({
        endpoint: endpoint,
        region: config.region, // 使用可配置的区域
        credentials: {
          accessKeyId: config.accessKey,
          secretAccessKey: config.secretKey,
        },
        forcePathStyle: true, // MinIO需要路径样式
        maxAttempts: 3,
      })
      console.log('S3 客户端初始化成功')
      return true
    } catch (error) {
      console.error('S3 客户端初始化失败:', error)
      uploadState.error = `MinIO 连接失败: ${error.message}`
      return false
    }
  }

  /**
   * 生成文件的唯一标识符，用于断点续传
   * 基于文件名、大小、最后修改时间生成MD5哈希
   */
  function generateFileHash(file) {
    const fileInfo = `${file.name}-${file.size}-${file.lastModified}`
    return CryptoJS.MD5(fileInfo).toString()
  }

  /**
   * 将文件分割成指定大小的块
   */
  function createFileChunks(file) {
    let chunkSize = uploadConfig.chunkSize
    
    // Multipart Upload要求分片至少5MB
    if (uploadState.useMultipartUpload && chunkSize < 5 * 1024 * 1024) {
      chunkSize = 5 * 1024 * 1024
      uploadConfig.chunkSize = chunkSize
    }
    
    const chunks = []
    const totalChunks = Math.ceil(file.size / chunkSize)

    for (let i = 0; i < totalChunks; i++) {
      const start = i * chunkSize
      const end = Math.min(start + chunkSize, file.size)
      
      chunks.push({
        index: i,
        size: end - start,
        blob: file.slice(start, end),
        retries: 0
      })
    }

    console.log(`文件分割成 ${totalChunks} 个块`)
    return chunks
  }

  /**
   * 从本地存储加载断点续传信息
   */
  function loadResumeData(fileHash) {
    try {
      const saved = localStorage.getItem(`upload_${fileHash}`)
      if (saved) {
        const data = JSON.parse(saved)
        console.log('找到断点续传数据:', data)
        return data
      }
    } catch (error) {
      console.warn('加载断点续传数据失败:', error)
    }
    return null
  }

  /**
   * 保存断点续传信息到本地存储
   */
  function saveResumeData(fileHash, data) {
    try {
      localStorage.setItem(`upload_${fileHash}`, JSON.stringify(data))
    } catch (error) {
      console.warn('保存断点续传数据失败:', error)
    }
  }

  /**
   * 清除断点续传数据
   */
  function clearResumeData(fileHash) {
    try {
      localStorage.removeItem(`upload_${fileHash}`)
    } catch (error) {
      console.warn('清除断点续传数据失败:', error)
    }
  }

  /**
   * 检查并创建存储桶
   */
  async function ensureBucket() {
    try {
      // 检查存储桶是否存在
      try {
        await s3Client.send(new HeadBucketCommand({ Bucket: config.bucket }))
        console.log(`存储桶 "${config.bucket}" 已存在`)
      } catch (error) {
        if (error.name === 'NotFound' || error.name === 'NoSuchBucket' || error.$metadata?.httpStatusCode === 404) {
          // 存储桶不存在，创建它
          console.log(`存储桶 "${config.bucket}" 不存在，正在创建...`)
          await s3Client.send(new CreateBucketCommand({ Bucket: config.bucket }))
          console.log(`存储桶 "${config.bucket}" 创建成功`)
        } else {
          console.error('检查存储桶时发生意外错误:', error)
          throw error
        }
      }
      return true
    } catch (error) {
      console.error('检查/创建存储桶失败:', error)
      uploadState.error = `存储桶操作失败: ${error.message}`
      return false
    }
  }

  /**
   * 初始化Multipart Upload
   */
  async function initMultipartUpload(objectName) {
    try {
      console.log('初始化Multipart Upload...')
      const command = new CreateMultipartUploadCommand({
        Bucket: config.bucket,
        Key: objectName,
        ContentType: uploadState.file.type || 'application/octet-stream',
        Metadata: {
          'original-name': uploadState.file.name,
          'file-size': uploadState.file.size.toString(),
          'upload-time': new Date().toISOString()
        }
      })
      
      const response = await s3Client.send(command)
      uploadState.uploadId = response.UploadId
      console.log(`Multipart Upload初始化成功，UploadId: ${uploadState.uploadId}`)
      
      return response.UploadId
    } catch (error) {
      console.error('初始化Multipart Upload失败:', error)
      throw error
    }
  }

  /**
   * 上传单个Part
   */
  async function uploadPart(chunk, objectName) {
    const partNumber = chunk.index + 1
    
    // 跳过已上传的part
    if (uploadState.uploadedParts.has(partNumber)) {
      return uploadState.uploadedParts.get(partNumber)
    }

    // 转换Blob为ArrayBuffer
    const arrayBuffer = await chunk.blob.arrayBuffer()
    
    const command = new UploadPartCommand({
      Bucket: config.bucket,
      Key: objectName,
      PartNumber: partNumber,
      UploadId: uploadState.uploadId,
      Body: new Uint8Array(arrayBuffer)
    })
    
    const response = await s3Client.send(command)
    
    const partInfo = {
      PartNumber: partNumber,
      ETag: response.ETag.replace(/"/g, '')
    }
    
    uploadState.uploadedParts.set(partNumber, partInfo)
    console.log(`Part ${partNumber} 上传成功`)
    
    return partInfo
  }

  /**
   * 完成Multipart Upload（自动合并）
   */
  async function completeMultipartUpload(objectName) {
    try {
      console.log('开始完成Multipart Upload...')
      
      // 直接使用本地记录的Parts
      const parts = Array.from(uploadState.uploadedParts.values())
        .sort((a, b) => a.PartNumber - b.PartNumber)
      
      console.log(`合并 ${parts.length} 个parts`)
      
      const command = new CompleteMultipartUploadCommand({
        Bucket: config.bucket,
        Key: objectName,
        UploadId: uploadState.uploadId,
        MultipartUpload: {
          Parts: parts
        }
      })
      
      const response = await s3Client.send(command)
      console.log('✅ 文件已自动合并!', response.Key)
      
      return true
    } catch (error) {
      console.error('合并失败:', error.message)
      throw error
    }
  }

  /**
   * 中止Multipart Upload
   */
  async function abortMultipartUpload(objectName) {
    if (!uploadState.uploadId) return
    
    try {
      console.log('中止Multipart Upload...')
      
      const command = new AbortMultipartUploadCommand({
        Bucket: config.bucket,
        Key: objectName,
        UploadId: uploadState.uploadId
      })
      
      await s3Client.send(command)
      console.log('Multipart Upload已中止')
      
      // 清理状态
      uploadState.uploadId = null
      uploadState.uploadedParts.clear()
      
    } catch (error) {
      console.error('中止Multipart Upload失败:', error)
      throw error
    }
  }

  /**
   * 恢复未完成的上传
   */
  async function resumeMultipartUpload(objectName) {
    const resumeData = loadResumeData(generateFileHash(uploadState.file))
    
    if (resumeData?.uploadId) {
      try {
        uploadState.uploadId = resumeData.uploadId
        if (resumeData.uploadedChunks) {
          resumeData.uploadedChunks.forEach(index => {
            uploadState.uploadedChunks.add(index)
          })
        }
        console.log('恢复上传进度')
        return true
      } catch (error) {
        console.warn('恢复失败，开始新上传')
      }
    }
    
    return false
  }

  /**
   * 清理临时块文件
   */
  async function cleanupChunks(fileHash, totalChunks) {
    try {
      console.log('清理临时块文件...')
      
      const deletePromises = []
      for (let i = 0; i < totalChunks; i++) {
        const chunkName = `${fileHash}/chunk_${i.toString().padStart(6, '0')}`
        deletePromises.push(
          s3Client.send(new DeleteObjectCommand({
            Bucket: config.bucket,
            Key: chunkName
          })).catch(err => {
            console.warn(`删除块 ${i} 失败:`, err.message)
          })
        )
      }

      await Promise.all(deletePromises)
      console.log('临时块文件清理完成')
    } catch (error) {
      console.warn('清理临时块文件失败:', error)
    }
  }

  /**
   * 并发上传管理器
   */
  async function uploadPartsWithConcurrency(chunks, objectName) {
    const pendingChunks = chunks.filter(chunk => !uploadState.uploadedChunks.has(chunk.index))
    
    // 并发上传函数
    async function uploadWorker() {
      while (pendingChunks.length > 0 && uploadState.status === 'uploading') {
        const chunk = pendingChunks.shift()
        if (!chunk) continue
        
        try {
          await uploadPart(chunk, objectName)
          uploadState.uploadedChunks.add(chunk.index)
          
          // 更新进度
          uploadState.progress = Math.round((uploadState.uploadedChunks.size / chunks.length) * 100)
          console.log(`进度: ${uploadState.progress}%`)
          
        } catch (error) {
          chunk.retries = (chunk.retries || 0) + 1
          if (chunk.retries < uploadConfig.maxRetries) {
            pendingChunks.push(chunk) // 重新加入队列
          } else {
            throw error
          }
        }
      }
    }

    // 启动并发workers
    const workers = Array(uploadConfig.maxConcurrent).fill().map(() => uploadWorker())
    await Promise.all(workers)
  }

  // ===== 公共接口函数 =====

  /**
   * 选择文件并准备上传
   */
  async function selectFile(file) {
    if (!file) return false

    console.log('选择文件:', file.name, formatBytes(file.size))
    
    // 重置状态
    Object.assign(uploadState, {
      file,
      status: 'idle',
      progress: 0,
      uploadedSize: 0,
      totalSize: file.size,
      chunks: [],
      uploadedChunks: new Set(),
      failedChunks: new Set(),
      activeUploads: new Map(),
      error: null,
      startTime: null,
      endTime: null
    })

    // 分割文件
    uploadState.chunks = createFileChunks(file)
    
    // 检查是否有断点续传数据
    const fileHash = generateFileHash(file)
    const resumeData = loadResumeData(fileHash)
    
    if (resumeData && resumeData.totalChunks === uploadState.chunks.length) {
      // 恢复上传状态
      uploadState.uploadedChunks = new Set(resumeData.uploadedChunks)
      uploadState.progress = Math.round((uploadState.uploadedChunks.size / uploadState.chunks.length) * 100)
      uploadState.uploadedSize = uploadState.uploadedChunks.size * uploadConfig.chunkSize
      
      console.log(`恢复断点续传，已上传 ${uploadState.uploadedChunks.size}/${uploadState.chunks.length} 块`)
    }

    return true
  }

  /**
   * 开始上传
   */
  async function startUpload() {
    if (!uploadState.file || !canStart.value) return false

    if (!s3Client && !initS3Client()) {
      uploadState.status = 'error'
      return false
    }

    if (!(await ensureBucket())) {
      uploadState.status = 'error'
      return false
    }

    uploadState.status = 'uploading'
    uploadState.startTime = Date.now()
    uploadState.error = null

    const objectName = uploadState.file.name

    try {
      console.log('开始上传...')
      
      // 尝试恢复或初始化新上传
      if (!(await resumeMultipartUpload(objectName))) {
        await initMultipartUpload(objectName)
      }
      
      // 上传所有parts
      await uploadPartsWithConcurrency(uploadState.chunks, objectName)
      
      // 完成合并
      await completeMultipartUpload(objectName)
      
      uploadState.status = 'completed'
      uploadState.progress = 100
      
      console.log('🎉 上传完成!')
      return true
      
    } catch (error) {
      console.error('上传失败:', error.message)
      uploadState.status = 'error'
      uploadState.error = error.message
      return false
    }
  }

  /**
   * 暂停上传
   */
  function pauseUpload() {
    if (!canPause.value) return false
    
    uploadState.status = 'paused'
    console.log('上传已暂停')
    return true
  }

  /**
   * 继续上传
   */
  async function resumeUpload() {
    if (!canResume.value) return false
    
    console.log('继续上传...')
    return await startUpload()
  }

  /**
   * 停止上传并重置状态
   */
  function stopUpload() {
    uploadState.status = 'idle'
    uploadState.activeUploads.clear()
    console.log('上传已停止')
  }

  /**
   * 重置状态
   */
  function reset() {
    Object.assign(uploadState, {
      file: null,
      status: 'idle',
      progress: 0,
      uploadedSize: 0,
      totalSize: 0,
      chunks: [],
      uploadedChunks: new Set(),
      failedChunks: new Set(),
      activeUploads: new Map(),
      error: null,
      uploadId: null,
      uploadedParts: new Map()
    })
  }

  // ===== 工具函数 =====

  /**
   * 格式化字节大小
   */
  function formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes'
    
    const k = 1024
    const dm = decimals < 0 ? 0 : decimals
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
    
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
  }

  /**
   * 格式化时间（秒）
   */
  function formatTime(seconds) {
    if (seconds === 0 || !isFinite(seconds)) return '未知'
    
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)
    
    if (hours > 0) {
      return `${hours}时${minutes}分${secs}秒`
    } else if (minutes > 0) {
      return `${minutes}分${secs}秒`
    } else {
      return `${secs}秒`
    }
  }

  // 返回所有公共接口
  return {
    // 配置
    config,
    uploadConfig,
    
    // 状态
    uploadState,
    
    // 计算属性
    isUploading,
    isPaused,
    isCompleted,
    isError,
    canPause,
    canResume,
    canStart,
    uploadSpeed,
    remainingTime,
    
    // 方法
    selectFile,
    startUpload,
    pauseUpload,
    resumeUpload,
    stopUpload,
    reset,
    
    // 工具函数
    formatBytes,
    formatTime
  }
}
