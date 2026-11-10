import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import router from './router'
import { vSpotlight } from './ui/spotlight'

createApp(App).use(createPinia()).use(router).directive('spotlight', vSpotlight).mount('#app')
