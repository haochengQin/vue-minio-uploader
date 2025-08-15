<template>
  <div id="app">
    <!-- 应用标题 -->
    <header class="app-header">
      <h1>🌟 Vue 3 + MinIO 大文件上传示例</h1>
      <p class="app-subtitle">
        支持分片上传、断点续传、进度追踪的完整解决方案
      </p>
    </header>

    <!-- 功能特性介绍 -->
    <div class="features-section">
      <h2>✨ 功能特性</h2>
      <div class="features-grid">
        <div class="feature-card">
          <div class="feature-icon">📦</div>
          <h3>分片上传</h3>
          <p>大文件自动分割成小块，支持并发上传，提升传输效率</p>
        </div>
        <div class="feature-card">
          <div class="feature-icon">🔄</div>
          <h3>断点续传</h3>
          <p>网络中断或页面刷新后，可从已上传部分继续，节省时间</p>
        </div>
        <div class="feature-card">
          <div class="feature-icon">📊</div>
          <h3>实时进度</h3>
          <p>详细的上传进度显示，包括速度、剩余时间等统计信息</p>
        </div>
        <div class="feature-card">
          <div class="feature-icon">⚙️</div>
          <h3>灵活配置</h3>
          <p>可自定义分片大小、并发数量等参数，适应不同需求</p>
        </div>
      </div>
    </div>

    <!-- 主要上传组件 -->
    <FileUploader />

    <!-- 技术说明 -->
    <div class="tech-section">
      <h2>🛠️ 技术实现</h2>
      <div class="tech-grid">
        <div class="tech-item">
          <h4>前端技术栈</h4>
          <ul>
            <li><strong>Vue 3</strong> - 组合式API + 响应式系统</li>
            <li><strong>MinIO JavaScript SDK</strong> - S3兼容的对象存储客户端</li>
            <li><strong>CryptoJS</strong> - 文件哈希计算，支持断点续传</li>
            <li><strong>Vite</strong> - 现代前端构建工具</li>
          </ul>
        </div>
        <div class="tech-item">
          <h4>核心特性</h4>
          <ul>
            <li><strong>Composables模式</strong> - 逻辑复用和状态管理</li>
            <li><strong>文件分片算法</strong> - 智能分割和合并策略</li>
            <li><strong>并发控制</strong> - 限制同时上传的分片数量</li>
            <li><strong>错误重试</strong> - 自动重试失败的分片上传</li>
          </ul>
        </div>
      </div>
    </div>

    <!-- 使用说明 -->
    <div class="usage-section">
      <h2>📖 使用说明</h2>
      <div class="usage-steps">
        <div class="step">
          <div class="step-number">1</div>
          <div class="step-content">
            <h4>配置MinIO服务器</h4>
            <p>填写正确的MinIO服务器地址、端口、访问密钥等信息</p>
          </div>
        </div>
        <div class="step">
          <div class="step-number">2</div>
          <div class="step-content">
            <h4>调整上传参数</h4>
            <p>根据网络状况调整分片大小和并发数量</p>
          </div>
        </div>
        <div class="step">
          <div class="step-number">3</div>
          <div class="step-content">
            <h4>选择文件</h4>
            <p>点击或拖拽文件到上传区域</p>
          </div>
        </div>
        <div class="step">
          <div class="step-number">4</div>
          <div class="step-content">
            <h4>开始上传</h4>
            <p>点击开始上传，可随时暂停和继续</p>
          </div>
        </div>
      </div>
    </div>

    <!-- 注意事项 -->
    <div class="notes-section">
      <h2>⚠️ 注意事项</h2>
      <div class="notes-content">
        <div class="note-item">
          <h4>🔐 安全性</h4>
          <p>本示例将MinIO密钥直接保存在前端，仅适用于开发和测试环境。生产环境建议通过后端API获取临时凭证。</p>
        </div>
        <div class="note-item">
          <h4>🌐 跨域配置</h4>
          <p>确保MinIO服务器已正确配置CORS策略，允许前端域名的跨域请求。</p>
        </div>
        <div class="note-item">
          <h4>💾 存储限制</h4>
          <p>断点续传信息存储在浏览器localStorage中，清除浏览器数据会丢失断点信息。</p>
        </div>
        <div class="note-item">
          <h4>📱 浏览器兼容性</h4>
          <p>本应用使用现代JavaScript特性，建议使用Chrome、Firefox、Safari等现代浏览器。</p>
        </div>
      </div>
    </div>

    <!-- 页脚 -->
    <footer class="app-footer">
      <p>
        💡 基于 
        <a href="https://vuejs.org/" target="_blank" rel="noopener">Vue 3</a> + 
        <a href="https://min.io/" target="_blank" rel="noopener">MinIO</a> 
        构建的大文件上传解决方案
      </p>
      <p>
        📚 
        <a href="https://github.com/minio/minio-js" target="_blank" rel="noopener">MinIO JavaScript SDK</a> | 
        <a href="https://vitejs.dev/" target="_blank" rel="noopener">Vite</a> | 
        <a href="https://composition-api.vuejs.org/" target="_blank" rel="noopener">Vue Composition API</a>
      </p>
    </footer>
  </div>
</template>

<script setup>
import FileUploader from './components/FileUploader.vue'
</script>

<style scoped>
/* 应用整体布局 */
#app {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
    'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
  line-height: 1.6;
  color: #333;
}

/* 应用标题 */
.app-header {
  text-align: center;
  margin-bottom: 3rem;
  padding: 2rem 0;
  background: linear-gradient(135deg, rgba(255,255,255,0.9), rgba(255,255,255,0.7));
  border-radius: 16px;
  backdrop-filter: blur(10px);
}

.app-header h1 {
  margin: 0 0 1rem 0;
  font-size: 2.5rem;
  font-weight: 700;
  background: linear-gradient(135deg, #667eea, #764ba2);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.app-subtitle {
  font-size: 1.2rem;
  color: #666;
  margin: 0;
  font-weight: 400;
}

/* 功能特性区域 */
.features-section {
  margin: 3rem 0;
  padding: 2rem;
  background: white;
  border-radius: 16px;
  box-shadow: 0 10px 30px rgba(0,0,0,0.1);
}

.features-section h2 {
  text-align: center;
  margin-bottom: 2rem;
  font-size: 2rem;
  color: #333;
}

.features-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 2rem;
}

.feature-card {
  text-align: center;
  padding: 2rem;
  background: linear-gradient(135deg, #f8f9fa, #e9ecef);
  border-radius: 12px;
  transition: transform 0.3s ease, box-shadow 0.3s ease;
}

.feature-card:hover {
  transform: translateY(-5px);
  box-shadow: 0 15px 35px rgba(0,0,0,0.1);
}

.feature-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.feature-card h3 {
  margin: 1rem 0;
  font-size: 1.3rem;
  color: #495057;
}

.feature-card p {
  color: #6c757d;
  font-size: 0.95rem;
  line-height: 1.5;
  margin: 0;
}

/* 技术说明区域 */
.tech-section {
  margin: 3rem 0;
  padding: 2rem;
  background: linear-gradient(135deg, #667eea, #764ba2);
  border-radius: 16px;
  color: white;
}

.tech-section h2 {
  text-align: center;
  margin-bottom: 2rem;
  font-size: 2rem;
  color: white;
}

.tech-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 2rem;
}

.tech-item {
  background: rgba(255,255,255,0.1);
  padding: 2rem;
  border-radius: 12px;
  backdrop-filter: blur(10px);
}

.tech-item h4 {
  margin: 0 0 1rem 0;
  font-size: 1.3rem;
  color: #fff;
}

.tech-item ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

.tech-item li {
  margin: 0.8rem 0;
  padding-left: 1.5rem;
  position: relative;
  color: rgba(255,255,255,0.9);
}

.tech-item li::before {
  content: '▶';
  position: absolute;
  left: 0;
  color: #fff;
}

.tech-item strong {
  color: #fff;
}

/* 使用说明区域 */
.usage-section {
  margin: 3rem 0;
  padding: 2rem;
  background: white;
  border-radius: 16px;
  box-shadow: 0 10px 30px rgba(0,0,0,0.1);
}

.usage-section h2 {
  text-align: center;
  margin-bottom: 2rem;
  font-size: 2rem;
  color: #333;
}

.usage-steps {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.step {
  display: flex;
  align-items: flex-start;
  gap: 1.5rem;
  padding: 1.5rem;
  background: linear-gradient(135deg, #f8f9fa, #e9ecef);
  border-radius: 12px;
  transition: transform 0.3s ease;
}

.step:hover {
  transform: translateX(10px);
}

.step-number {
  width: 40px;
  height: 40px;
  background: linear-gradient(135deg, #28a745, #20c997);
  color: white;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  font-size: 1.2rem;
  flex-shrink: 0;
}

.step-content h4 {
  margin: 0 0 0.5rem 0;
  font-size: 1.2rem;
  color: #495057;
}

.step-content p {
  margin: 0;
  color: #6c757d;
  line-height: 1.5;
}

/* 注意事项区域 */
.notes-section {
  margin: 3rem 0;
  padding: 2rem;
  background: linear-gradient(135deg, #ffeaa7, #fdcb6e);
  border-radius: 16px;
}

.notes-section h2 {
  text-align: center;
  margin-bottom: 2rem;
  font-size: 2rem;
  color: #2d3436;
}

.notes-content {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1.5rem;
}

.note-item {
  background: rgba(255,255,255,0.9);
  padding: 1.5rem;
  border-radius: 12px;
  border-left: 4px solid #e17055;
}

.note-item h4 {
  margin: 0 0 1rem 0;
  font-size: 1.1rem;
  color: #2d3436;
}

.note-item p {
  margin: 0;
  color: #636e72;
  font-size: 0.95rem;
  line-height: 1.5;
}

/* 页脚 */
.app-footer {
  margin-top: 4rem;
  padding: 2rem 0;
  text-align: center;
  border-top: 2px solid rgba(255,255,255,0.3);
  color: rgba(255,255,255,0.8);
}

.app-footer p {
  margin: 0.5rem 0;
  font-size: 0.9rem;
}

.app-footer a {
  color: #fff;
  text-decoration: none;
  font-weight: 500;
  transition: color 0.3s ease;
}

.app-footer a:hover {
  color: #ffeaa7;
  text-decoration: underline;
}

/* 响应式设计 */
@media (max-width: 768px) {
  #app {
    padding: 1rem;
  }
  
  .app-header h1 {
    font-size: 2rem;
  }
  
  .app-subtitle {
    font-size: 1rem;
  }
  
  .features-grid,
  .tech-grid,
  .notes-content {
    grid-template-columns: 1fr;
  }
  
  .usage-steps {
    gap: 1rem;
  }
  
  .step {
    flex-direction: column;
    text-align: center;
    gap: 1rem;
  }
  
  .step:hover {
    transform: none;
  }
}

@media (max-width: 480px) {
  .feature-card,
  .tech-item,
  .note-item {
    padding: 1.5rem;
  }
  
  .app-header h1 {
    font-size: 1.8rem;
  }
  
  .features-section h2,
  .tech-section h2,
  .usage-section h2,
  .notes-section h2 {
    font-size: 1.5rem;
  }
}
</style>
