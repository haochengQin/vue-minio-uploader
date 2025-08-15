#!/usr/bin/env node

/**
 * 服务端文件合并脚本示例
 * 
 * 此脚本演示如何在服务端合并前端上传的文件块
 * 使用Node.js和MinIO JavaScript SDK
 * 
 * 使用方法:
 * node server-merge-example.js <metadata-file-name>
 * 
 * 例如:
 * node server-merge-example.js abc123_example.txt.metadata
 */

const Minio = require('minio')
const fs = require('fs')
const path = require('path')

// MinIO 配置 - 请根据您的实际配置修改
const MINIO_CONFIG = {
  endPoint: '192.168.0.230',
  port: 59000,
  useSSL: false,
  accessKey: 'nLYaGutE9MfPpo6scvmK',
  secretKey: 'LEacE0lEv58A1zgDvGc0kEyUSd8u5yo9dtI36DEF',
  region: 'cn-southeast-ap-1' // 添加区域配置
}

const BUCKET_NAME = 'for-test-1'

async function mergeFileChunks(metadataFileName) {
  console.log(`开始合并文件，元数据: ${metadataFileName}`)
  
  // 初始化 MinIO 客户端
  const minioClient = new Minio.Client(MINIO_CONFIG)
  
  try {
    // 1. 下载并解析元数据文件
    console.log('1. 读取元数据文件...')
    const metadataStream = await minioClient.getObject(BUCKET_NAME, metadataFileName)
    const metadataBuffer = await streamToBuffer(metadataStream)
    const metadata = JSON.parse(metadataBuffer.toString())
    
    console.log(`文件信息:`)
    console.log(`  - 原始文件名: ${metadata.originalName}`)
    console.log(`  - 文件哈希: ${metadata.fileHash}`)
    console.log(`  - 文件大小: ${formatBytes(metadata.fileSize)}`)
    console.log(`  - 分片数量: ${metadata.totalChunks}`)
    console.log(`  - 上传时间: ${metadata.uploadTime}`)
    
    // 2. 检查所有块是否存在
    console.log('2. 检查文件块完整性...')
    const missingChunks = []
    
    for (let i = 0; i < metadata.totalChunks; i++) {
      const chunkKey = `${metadata.fileHash}/chunk_${i.toString().padStart(6, '0')}`
      try {
        await minioClient.statObject(BUCKET_NAME, chunkKey)
      } catch (error) {
        if (error.code === 'NotFound') {
          missingChunks.push(i)
        } else {
          throw error
        }
      }
    }
    
    if (missingChunks.length > 0) {
      throw new Error(`缺少文件块: ${missingChunks.join(', ')}`)
    }
    
    console.log('✅ 所有文件块完整')
    
    // 3. 下载所有块
    console.log('3. 下载文件块...')
    const chunks = []
    
    for (let i = 0; i < metadata.totalChunks; i++) {
      const chunkKey = `${metadata.fileHash}/chunk_${i.toString().padStart(6, '0')}`
      console.log(`  下载块 ${i + 1}/${metadata.totalChunks}: ${chunkKey}`)
      
      const chunkStream = await minioClient.getObject(BUCKET_NAME, chunkKey)
      const chunkBuffer = await streamToBuffer(chunkStream)
      chunks.push(chunkBuffer)
    }
    
    // 4. 合并文件块
    console.log('4. 合并文件块...')
    const mergedBuffer = Buffer.concat(chunks)
    
    console.log(`合并后文件大小: ${formatBytes(mergedBuffer.length)}`)
    
    if (mergedBuffer.length !== metadata.fileSize) {
      console.warn(`⚠️  警告: 合并后大小 (${mergedBuffer.length}) 与原始大小 (${metadata.fileSize}) 不匹配`)
    }
    
    // 5. 上传合并后的文件
    console.log('5. 上传合并后的文件...')
    const finalObjectName = `merged/${metadata.originalName}`
    
    await minioClient.putObject(
      BUCKET_NAME,
      finalObjectName,
      mergedBuffer,
      mergedBuffer.length,
      {
        'Content-Type': 'application/octet-stream',
        'x-amz-meta-original-name': metadata.originalName,
        'x-amz-meta-file-hash': metadata.fileHash,
        'x-amz-meta-merge-time': new Date().toISOString(),
        'x-amz-meta-original-size': metadata.fileSize.toString()
      }
    )
    
    console.log(`✅ 文件合并完成: ${finalObjectName}`)
    
    // 6. 清理临时文件
    console.log('6. 清理临时文件...')
    
    // 删除文件块
    const deletePromises = []
    for (let i = 0; i < metadata.totalChunks; i++) {
      const chunkKey = `${metadata.fileHash}/chunk_${i.toString().padStart(6, '0')}`
      deletePromises.push(
        minioClient.removeObject(BUCKET_NAME, chunkKey).catch(err => {
          console.warn(`删除块 ${chunkKey} 失败:`, err.message)
        })
      )
    }
    
    // 删除元数据文件
    deletePromises.push(
      minioClient.removeObject(BUCKET_NAME, metadataFileName).catch(err => {
        console.warn(`删除元数据文件失败:`, err.message)
      })
    )
    
    await Promise.all(deletePromises)
    console.log('✅ 临时文件清理完成')
    
    return finalObjectName
    
  } catch (error) {
    console.error('❌ 文件合并失败:', error.message)
    throw error
  }
}

// 辅助函数：将流转换为Buffer
function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = []
    stream.on('data', chunk => chunks.push(chunk))
    stream.on('end', () => resolve(Buffer.concat(chunks)))
    stream.on('error', reject)
  })
}

// 辅助函数：格式化字节大小
function formatBytes(bytes, decimals = 2) {
  if (bytes === 0) return '0 Bytes'
  
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

// 批量合并功能
async function batchMerge() {
  console.log('扫描待合并的文件...')
  
  const minioClient = new Minio.Client(MINIO_CONFIG)
  
  try {
    const stream = minioClient.listObjects(BUCKET_NAME, '', true)
    const metadataFiles = []
    
    stream.on('data', obj => {
      if (obj.name.endsWith('.metadata')) {
        metadataFiles.push(obj.name)
      }
    })
    
    stream.on('end', async () => {
      if (metadataFiles.length === 0) {
        console.log('没有找到待合并的文件')
        return
      }
      
      console.log(`找到 ${metadataFiles.length} 个待合并文件:`)
      metadataFiles.forEach((file, index) => {
        console.log(`  ${index + 1}. ${file}`)
      })
      
      for (const metadataFile of metadataFiles) {
        try {
          console.log(`\n开始合并: ${metadataFile}`)
          await mergeFileChunks(metadataFile)
          console.log(`合并完成: ${metadataFile}`)
        } catch (error) {
          console.error(`合并失败 ${metadataFile}:`, error.message)
        }
      }
      
      console.log('\n所有文件处理完成')
    })
    
    stream.on('error', error => {
      console.error('列出对象失败:', error)
    })
    
  } catch (error) {
    console.error('批量合并失败:', error)
  }
}

// 主函数
async function main() {
  const args = process.argv.slice(2)
  
  if (args.length === 0) {
    console.log('用法:')
    console.log('  合并单个文件: node server-merge-example.js <metadata-file-name>')
    console.log('  批量合并:     node server-merge-example.js --batch')
    console.log('')
    console.log('示例:')
    console.log('  node server-merge-example.js abc123_example.txt.metadata')
    console.log('  node server-merge-example.js --batch')
    process.exit(1)
  }
  
  if (args[0] === '--batch') {
    await batchMerge()
  } else {
    const metadataFileName = args[0]
    await mergeFileChunks(metadataFileName)
  }
}

// 错误处理
process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的Promise拒绝:', reason)
  process.exit(1)
})

// 运行主函数
if (require.main === module) {
  main().catch(error => {
    console.error('程序执行失败:', error)
    process.exit(1)
  })
}

module.exports = {
  mergeFileChunks,
  batchMerge
}
