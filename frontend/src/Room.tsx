import { DogBody, DogHead } from './Dog.tsx'
import { Sun } from './Sun.tsx'

/** Illustration of the consulting room, standing in until there is a real photo. */
export function Room() {
  return (
    <svg className="room" viewBox="0 0 900 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="wall" x1="0" x2="1"><stop stopColor="#b99f86" /><stop offset="1" stopColor="#d8c3a8" /></linearGradient>
        <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#cfe6ea" /><stop offset="1" stopColor="#f6efd4" /></linearGradient>
        <linearGradient id="seat" x1="0" x2="1"><stop stopColor="#a4522b" /><stop offset="1" stopColor="#c8703f" /></linearGradient>
        <clipPath id="panes"><path d="M316 86h122v268H316zM452 86h122v268H452z" /></clipPath>
      </defs>
      <path fill="url(#wall)" d="M0 0h900v560H0z" />
      <path fill="#6b4630" d="M0 560h900v140H0z" />
      <path fill="#543524" d="M0 560h900v10H0z" />
      {/* Light falling from the window */}
      <path fill="#fff3cf" opacity=".28" d="M350 90h230l170 470H470z" />
      <path fill="#f4ecdc" d="M300 70h290v300H300z" />
      <path fill="url(#sky)" d="M316 86h122v268H316zM452 86h122v268H452z" />
      {/* The sun from the logo, rising behind the hills */}
      <g clipPath="url(#panes)">
        <g className="sunrise">
          <Sun x="317" y="176" width="120" height="121.5" />
        </g>
      </g>
      <path fill="#7fa577" d="M316 300q40-46 78-20 24-26 44-12v86H316zM452 282q30-30 62-8 34-22 60 6v74H452z" />
      <path fill="#e7dcc6" d="M284 370h322v16H284z" />
      <path fill="#24503a" d="M214 40q70 130 34 340-8 90 6 180h-94V40zM676 40q-66 130-32 340 8 90-4 180h90V40z" />
      <path fill="#1a3e2c" d="M186 40q26 240 0 520h-26V40zM704 40q-24 240 0 520h26V40z" />
      <path fill="#3b2a20" d="M130 32h630v10H130z" />
      {/* Lamp */}
      <path fill="#2c2621" d="M786 250h8v318h-8zM752 566h76v10h-76z" />
      <path fill="#f7e3ad" d="M750 168h80l28 90H722z" />
      <path fill="#e6c987" d="M804 168h26l28 90h-38z" />
      {/* Armchair */}
      <ellipse cx="486" cy="640" rx="190" ry="18" fill="#3a2418" opacity=".5" />
      <path fill="#2c1b12" d="M370 590h14l-10 50h-10zM588 590h14l8 50h-10z" />
      <path fill="url(#seat)" d="M388 330q98-40 196 0 24 100 12 220H376q-12-120 12-220z" />
      <path fill="#8c4322" d="M404 470h164v40H404z" />
      <path fill="#d58350" d="M396 490q90-24 180 0v52H396z" />
      <path fill="#dcea8a" d="M462 366l80-13 13 74-80 15z" />
      <DogBody />
      <path fill="#b6602f" d="M340 440q42-24 58 18l6 140h-52q-26-90-12-158zM632 440q-42-24-58 18l-6 140h52q26-90 12-158z" />
      <DogHead />
      {/* Table with a coffee */}
      <path fill="#8b5c3a" d="M640 510h130v12H640z" />
      <path fill="#6f4629" d="M660 522h9l-8 108h-8zM742 522h9l8 108h-8z" />
      <path fill="#fff" d="M682 484h38v14q-2 12-19 12t-19-12z" />
      <path fill="none" stroke="#fff" strokeWidth="5" d="M720 488q14 0 10 9-3 6-12 6" />
      <path fill="#7a4a2a" d="M685 484h32v4h-32z" />
      {/* Plant */}
      <path fill="#e9e1cf" d="M92 500h96l-14 136h-68z" />
      <path fill="#cfc4ac" d="M150 500h38l-14 136h-34z" />
      <g fill="#2f6b43">
        <path d="M138 504Q40 420 26 290q90 60 118 212zM144 504q-20-160 22-264 40 130-14 264zM146 504q30-130 128-190-16 130-120 192z" />
        <path fill="#418556" d="M140 504Q70 380 96 250q60 100 52 254zM146 504q60-60 120-62-40 60-116 66zM140 504Q80 450 20 446q50 58 118 62z" />
      </g>
    </svg>
  )
}
