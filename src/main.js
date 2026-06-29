import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import Antd from 'ant-design-vue'
import 'ant-design-vue/dist/reset.css'
import './style.css'

// 没有任何 SurveyJS 的引用了！

const app = createApp(App)
app.use(createPinia())
app.use(Antd)
app.mount('#app')