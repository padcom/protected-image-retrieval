import { createApp } from 'vue'
import App from './App.vue'
import { startServiceWorker } from './service-worker.js'

startServiceWorker()
  .catch(error => console.error('Protected images will not load:', error))
  .then(() => createApp(App).mount('#app'))
