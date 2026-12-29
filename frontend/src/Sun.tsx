import type { SVGProps } from 'react'

/** The sun from the logo, coloured in. */
export function Sun(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 960 972" aria-hidden="true" {...props}>
      <path fill="#f9c65b" d="M563 45L602 270 735 205 680 310 820 295 725 405 865 440 735 505 930 597 720 610 785 715 665 680 745 920 545 740 485 855 465 750 335 940 365 725 220 795 300 680 150 760 245 585 70 585 215 512 40 410 240 425 165 325 310 370 190 170 380 290 370 130 460 250z" />
      <image href="/sun.svg" width="960" height="972" />
    </svg>
  )
}
