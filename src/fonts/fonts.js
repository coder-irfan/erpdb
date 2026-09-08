import localFont from 'next/font/local'

export const iranyekan = localFont({
  src: [
    {
      path: './Iranyekan-light.woff2',
      weight: '300',
      style: 'normal'
    },
    {
      path: './Iranyekan-medium.woff2',
      weight: '500',
      style: 'normal'
    },
    {
      path: './Iranyekan-bold.woff2',
      weight: '700',
      style: 'normal'
    },
    {
      path: './Iranyekan-extrabold.woff2',
      weight: '800',
      style: 'normal'
    },
    {
      path: './Iranyekan-black.woff2',
      weight: '900',
      style: 'normal'
    }
  ],
  variable: '--font-iranyekan',
  display: 'swap'
})
