#!/usr/bin/env node

/**
 * MinIO 连接调试工具
 * 用于测试连接和基本操作
 */

import { S3Client, HeadBucketCommand, CreateBucketCommand, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3'

// 配置信息 - 与应用保持一致
const CONFIG = {
  endpoint: 'http://192.168.0.230:59000',
  region: 'cn-southeast-ap-1',
  accessKeyId: 'nLYaGutE9MfPpo6scvmK',
  secretAccessKey: 'LEacE0lEv58A1zgDvGc0kEyUSd8u5yo9dtI36DEF',
  bucket: 'for-test-1'
}

async function testConnection() {
  console.log('🧪 开始测试MinIO连接...')
  console.log('配置信息:', {
    endpoint: CONFIG.endpoint,
    region: CONFIG.region,
    bucket: CONFIG.bucket,
    accessKey: CONFIG.accessKeyId.substring(0, 8) + '...'
  })

  // 1. 创建S3客户端
  console.log('\n1️⃣ 初始化S3客户端...')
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
  console.log('✅ S3客户端创建成功')

  // 2. 测试存储桶
  console.log('\n2️⃣ 检查存储桶...')
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: CONFIG.bucket }))
    console.log(`✅ 存储桶 "${CONFIG.bucket}" 已存在`)
  } catch (error) {
    console.log(`❌ 存储桶检查失败:`, {
      name: error.name,
      message: error.message,
      httpStatus: error.$metadata?.httpStatusCode,
      errorCode: error.Code
    })

    if (error.name === 'NotFound' || error.name === 'NoSuchBucket' || error.$metadata?.httpStatusCode === 404) {
      console.log('🔄 尝试创建存储桶...')
      try {
        await s3Client.send(new CreateBucketCommand({ Bucket: CONFIG.bucket }))
        console.log(`✅ 存储桶 "${CONFIG.bucket}" 创建成功`)
      } catch (createError) {
        console.log('❌ 创建存储桶失败:', createError.message)
        return false
      }
    } else {
      return false
    }
  }

  // 3. 测试对象上传
  console.log('\n3️⃣ 测试对象上传...')
  const testKey = 'debug-test-' + Date.now()
  const testContent = 'Hello MinIO! This is a test file.'

  try {
    await s3Client.send(new PutObjectCommand({
      Bucket: CONFIG.bucket,
      Key: testKey,
      Body: testContent,
      ContentType: 'text/plain'
    }))
    console.log(`✅ 测试文件上传成功: ${testKey}`)
  } catch (error) {
    console.log('❌ 文件上传失败:', {
      name: error.name,
      message: error.message,
      httpStatus: error.$metadata?.httpStatusCode,
      errorCode: error.Code
    })
    return false
  }

  // 4. 测试对象检查
  console.log('\n4️⃣ 测试对象检查...')
  try {
    await s3Client.send(new HeadObjectCommand({
      Bucket: CONFIG.bucket,
      Key: testKey
    }))
    console.log(`✅ 测试文件检查成功: ${testKey}`)
  } catch (error) {
    console.log('❌ 文件检查失败:', {
      name: error.name,
      message: error.message,
      httpStatus: error.$metadata?.httpStatusCode,
      errorCode: error.Code
    })
  }

  // 5. 测试不存在的对象
  console.log('\n5️⃣ 测试不存在对象的检查...')
  const nonExistentKey = 'this-file-does-not-exist-' + Date.now()
  try {
    await s3Client.send(new HeadObjectCommand({
      Bucket: CONFIG.bucket,
      Key: nonExistentKey
    }))
    console.log('⚠️  意外：不存在的文件竟然存在!')
  } catch (error) {
    console.log(`✅ 正确处理不存在的文件:`, {
      name: error.name,
      message: error.message,
      httpStatus: error.$metadata?.httpStatusCode,
      errorCode: error.Code
    })
  }

  console.log('\n🎉 所有测试完成!')
  return true
}

// 错误处理
process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ 未处理的Promise拒绝:', reason)
  process.exit(1)
})

// 运行测试
testConnection().then(success => {
  if (success) {
    console.log('\n✅ 连接测试成功! MinIO配置正确。')
    process.exit(0)
  } else {
    console.log('\n❌ 连接测试失败! 请检查配置。')
    process.exit(1)
  }
}).catch(error => {
  console.error('❌ 测试过程中发生错误:', error)
  process.exit(1)
})

export { testConnection }
