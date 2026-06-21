import Tres from '@tresjs/core'

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(Tres)
})
