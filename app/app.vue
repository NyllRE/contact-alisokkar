<script setup lang="ts">
const title = 'Ali Sokkar — Contact'
const description = 'An explorable alchemist\'s lab. Pan the canvas, find the contact links, disturb the liquid.'

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  twitterCard: 'summary_large_image'
})

const schemaOrg = {
  '@type': 'Person',
  'name': 'Ali Sokkar',
  'url': 'https://alisokkar.dev',
  'sameAs': [
    'https://github.com/nyllre',
    'https://x.com/nyllre',
    'https://instagram.com/nyll.dev',
    'https://www.linkedin.com/in/ali-sokkar/',
    'https://t.me/index_ts'
  ],
  'email': 'mailto:contact@alisokkar.dev',
  'telephone': '+905013293610'
}

useHead({
  script: [
    { type: 'application/ld+json', innerHTML: JSON.stringify(schemaOrg) }
  ]
})
</script>

<template>
  <UApp>
    <NuxtPage />
  </UApp>
</template>
