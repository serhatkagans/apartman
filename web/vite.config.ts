import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Göreli yollar: uygulama https://aiotechs.cloud/apartman/ gibi bir alt klasörde de çalışır
  // (HashRouter kullanıldığı için sunucuda ek yönlendirme kuralı gerekmez).
  base: './',
})
