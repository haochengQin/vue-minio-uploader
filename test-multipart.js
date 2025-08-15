#!/usr/bin/env node

/**
 * Multipart Upload 测试脚本
 * 用于验证修复是否有效
 */

import { 
  S3Client, 
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  ListPartsCommand,
  AbortMultipartUploadCommand
} from '@aws-sdk/client-s3'

// 配置信息
const CONFIG = {
  endpoint: 'http://192.168.0.230:59000',
  region: 'cn-southeast-ap-1',
  accessKeyId: 'nLYaGutE9MfPpo6scvmK',
  secretAccessKey: 'LEacE0lEv58A1zgDvGc0kEyUSd8u5yo9dtI36DEF',
  bucket: 'for-test-1'
}

async function testMultipartUpload() {
  console.log('🧪 开始测试Multipart Upload...')
  
  // 1. 创建S3客户端
  const s3Client = new S3Client({
    endpoint: CONFIG.endpoint,
    region: CONFIG.region,
    credentials: {
      accessKeyId: CONFIG.accessKeyId,
      secretAccessKey: CONFIG.secretAccessKey,
    },
    forcePathStyle: true,
    maxAttempts: 3,
  })

  const testKey = `test-multipart-${Date.now()}.txt`
  let uploadId = null

  try {
    // 2. 初始化Multipart Upload
    console.log('\n1️⃣ 初始化Multipart Upload...')
    const initCommand = new CreateMultipartUploadCommand({
      Bucket: CONFIG.bucket,
      Key: testKey,
      ContentType: 'text/plain'
    })
    
    const initResponse = await s3Client.send(initCommand)
    uploadId = initResponse.UploadId
    console.log(`✅ UploadId: ${uploadId}`)

    // 3. 创建测试数据（每个Part至少5MB，除了最后一个）
    const minPartSize = 5 * 1024 * 1024 // 5MB
    
    // 创建5MB的数据
    const createPartData = (size) => {
      const data = new Uint8Array(size)
      for (let i = 0; i < size; i++) {
        data[i] = (i % 256) // 填充0-255的循环数据
      }
      return data
    }
    
    const testData1 = createPartData(minPartSize) // 恰好5MB
    const testData2 = createPartData(minPartSize) // 恰好5MB  
    const testData3 = createPartData(1024) // 最后一个Part可以小于5MB
    
    console.log(`Part1大小: ${(testData1.length / 1024 / 1024).toFixed(2)}MB`)
    console.log(`Part2大小: ${(testData2.length / 1024 / 1024).toFixed(2)}MB`)
    console.log(`Part3大小: ${(testData3.length / 1024).toFixed(2)}KB`)

    // 4. 上传Part 1
    console.log('\n2️⃣ 上传Part 1...')
    const part1Command = new UploadPartCommand({
      Bucket: CONFIG.bucket,
      Key: testKey,
      PartNumber: 1,
      UploadId: uploadId,
      Body: testData1
    })
    
    const part1Response = await s3Client.send(part1Command)
    console.log(`✅ Part 1 ETag: ${part1Response.ETag}`)

    // 5. 上传Part 2
    console.log('\n3️⃣ 上传Part 2...')
    const part2Command = new UploadPartCommand({
      Bucket: CONFIG.bucket,
      Key: testKey,
      PartNumber: 2,
      UploadId: uploadId,
      Body: testData2
    })
    
    const part2Response = await s3Client.send(part2Command)
    console.log(`✅ Part 2 ETag: ${part2Response.ETag}`)

    // 6. 上传Part 3
    console.log('\n4️⃣ 上传Part 3...')
    const part3Command = new UploadPartCommand({
      Bucket: CONFIG.bucket,
      Key: testKey,
      PartNumber: 3,
      UploadId: uploadId,
      Body: testData3
    })
    
    const part3Response = await s3Client.send(part3Command)
    console.log(`✅ Part 3 ETag: ${part3Response.ETag}`)

    // 7. 列出已上传的Parts
    console.log('\n5️⃣ 验证已上传的Parts...')
    const listCommand = new ListPartsCommand({
      Bucket: CONFIG.bucket,
      Key: testKey,
      UploadId: uploadId
    })
    
    const listResponse = await s3Client.send(listCommand)
    const parts = listResponse.Parts || []
    
    console.log(`发现 ${parts.length} 个Parts:`)
    parts.forEach(part => {
      console.log(`  Part ${part.PartNumber}: ${part.ETag} (大小: ${part.Size} 字节)`)
    })

    if (parts.length !== 3) {
      throw new Error(`期望3个Parts，实际找到${parts.length}个`)
    }

    // 8. 完成Multipart Upload
    console.log('\n6️⃣ 完成Multipart Upload...')
    const completeParts = parts.map(part => ({
      PartNumber: part.PartNumber,
      ETag: part.ETag.replace(/"/g, '') // 移除引号
    })).sort((a, b) => a.PartNumber - b.PartNumber)

    console.log('准备合并的Parts:', completeParts)

    const completeCommand = new CompleteMultipartUploadCommand({
      Bucket: CONFIG.bucket,
      Key: testKey,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: completeParts
      }
    })
    
    const completeResponse = await s3Client.send(completeCommand)
    console.log(`✅ 文件合并成功!`)
    console.log(`   Location: ${completeResponse.Location}`)
    console.log(`   ETag: ${completeResponse.ETag}`)
    console.log(`   Key: ${completeResponse.Key}`)

    console.log('\n🎉 Multipart Upload测试成功!')
    return true

  } catch (error) {
    console.error('\n❌ Multipart Upload测试失败:', {
      errorName: error.name,
      errorMessage: error.message,
      httpStatus: error.$metadata?.httpStatusCode,
      uploadId: uploadId
    })

    // 尝试清理
    if (uploadId) {
      try {
        console.log('\n🧹 清理未完成的上传...')
        const abortCommand = new AbortMultipartUploadCommand({
          Bucket: CONFIG.bucket,
          Key: testKey,
          UploadId: uploadId
        })
        await s3Client.send(abortCommand)
        console.log('✅ 清理完成')
      } catch (abortError) {
        console.error('❌ 清理失败:', abortError.message)
      }
    }

    return false
  }
}

// 运行测试
testMultipartUpload().then(success => {
  process.exit(success ? 0 : 1)
}).catch(error => {
  console.error('💥 测试过程中发生异常:', error)
  process.exit(1)
})
