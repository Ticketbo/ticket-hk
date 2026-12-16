import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Noto_Sans_HK, Geist_Mono } from 'next/font/google'
import './globals.css'

const notoSansHK = Noto_Sans_HK({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-noto-hk' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export const metadata: Metadata = {
  title: 'hkticket | 香港個人網店',
  description: 'hkticket 個人網店：現貨、Hold 貨一目了然，支援地鐵面交及順豐到付，FPS / PayMe / 現金付款。',
  generator: 'v0.app',
  icons: {
    icon: [
      { url: '/icon-light-32x32.png', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark-32x32.png', media: '(prefers-color-scheme: dark)' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#1E1654',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="zh-HK" className={`light ${notoSansHK.variable} ${geistMono.variable} bg-background`}>
      <body className="font-sans text-foreground antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
