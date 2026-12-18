<script setup>
// Bound rather than written directly in the template, where Vite would treat
// it as a bundled asset and fail the build
const image = '/files/test.png'
</script>

<template>
  <img :src="image" alt="Protected test image">
</template>
