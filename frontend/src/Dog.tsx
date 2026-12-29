/** The practice's dog, asleep in the armchair. Two parts, so that the armrests go between them. */
export function DogBody() {
  return (
    <g>
      <path fill="#2d2826" d="M396 502q-10-58 38-78 58-22 112 0 50 22 44 78z" />
      <path fill="#4a3c30" d="M420 440q50-26 108-10-56-2-104 26z" />
      <path fill="#3b322c" d="M500 502q-6-54 40-56 42 2 48 56z" />
      <path fill="none" stroke="#5a4838" strokeWidth="3" strokeLinecap="round" d="M440 452l14 7M462 444l14 8M452 470l14 7M484 460l12 8M474 482l12 6" />
      {/* Hind paw and tail */}
      <path fill="#b98a4e" d="M478 504q-4-18 18-18h44q10 10 0 18z" />
      <path fill="none" stroke="#7d5a33" strokeWidth="2.5" strokeLinecap="round" d="M488 496v7M497 495v8" />
      <path fill="none" stroke="#2d2826" strokeWidth="15" strokeLinecap="round" d="M570 494q-6 34-34 40" />
      <path fill="none" stroke="#8a6638" strokeWidth="6" strokeLinecap="round" d="M560 520q-8 11-22 14" />
    </g>
  )
}

export function DogHead() {
  return (
    <g>
      {/* Front leg over the armrest */}
      <path fill="none" stroke="#8a6638" strokeWidth="21" strokeLinecap="round" d="M402 446q-22 10-22 48" />
      <path fill="#c99c5f" d="M367 486q13-8 26 0 5 22-13 23-18-1-13-23z" />
      <path fill="none" stroke="#7d5a33" strokeWidth="2.5" strokeLinecap="round" d="M376 499v8M385 499v8" />
      {/* Neck and head */}
      <path fill="#2d2826" d="M372 380q40-24 72 12 18 26 4 60-40 10-70-10z" />
      <path fill="#2d2826" d="M352 398q14-34 54-32 38 6 38 44-2 34-46 34-52-2-46-46z" />
      {/* Greying muzzle, tan bridge, nose */}
      <path fill="#ddd3c1" d="M362 404q-30 0-46 14-10 20 10 26 40 8 70-2 18-14 4-30-18-10-38-8z" />
      <path fill="#b98a4e" d="M368 396q-24 2-42 16 22 0 46-4z" />
      <path fill="#1b1716" d="M312 416q2-10 16-9 8 3 5 11-6 9-15 8-7-3-6-10z" />
      <path fill="none" stroke="#6b5b4c" strokeWidth="2.5" strokeLinecap="round" d="M322 428q14 10 42 6" />
      <path fill="none" stroke="#a89a88" strokeWidth="3" strokeLinecap="round" d="M399 410l8 5M401 421l8 4M397 432l8 3" />
      {/* Closed eye under a cream eyebrow */}
      <path fill="#ead9b6" d="M362 388q8-12 22-7 2 7-8 8-8 0-14 6z" />
      <path fill="none" stroke="#d8c7a4" strokeWidth="3" strokeLinecap="round" d="M372 400q8 7 17 1" />
      {/* Floppy ear */}
      <path fill="#4a3c30" d="M398 368q30-4 42 22 12 34 0 60-24-6-32-34-2-26-10-48z" />
      <path fill="#7d5a33" d="M400 368q24-2 34 16-16-6-30-4z" />
    </g>
  )
}
