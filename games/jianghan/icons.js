const glyph={
  advisor:'M1 9Q12-2 23 9L12 20zM6 6l6 14 6-14M12 4v16m-2 2 4-4m0 4-4-4M5 13q7-7 14 0',
  city:'M2 9l4-1 6-5 6 5 4 1-3 2H5L2 9M6 12v8m12-8v8M3 21h18M9 20v-6h6v6M12 1v2M5 8h14',
  build:'M3 19L14 8m-4-3 4-2 7 7-2 2-5-4M3 19l2 2 9-10M4 4l3 1 13 14-2 2L5 7z',
  people:'M2 21q1-7 10-7t10 7M8 14l6 7m2-7-4 4M8 6v3a4 4 0 008 0V6M6 6h12M7 6l2-4h6l2 4',
  diplomacy:'M2 6h20v14H2zM2 7l8 6m4 0 8-6M4 18l4-4m12 4-4-4M10 11h4v5h-4zM7 4l5-2 5 2',
  army:'M12 2l8 3v6q0 7-8 11Q4 18 4 11V5zM12 5v13M8 9l4-2 4 2m-8 3 4-2 4 2',
  march:'M4 3l4 1 12 13-3 3L4 7zM14 20l6-6m-2 4 4 4M15 8l5-5v4l-3 3M9 14l-5 5m-1-5 7 7M2 22l4-4',
  trade:'M2 13h20l-4 6H7zM4 22q4-2 8 0 4-2 8 0M11 12V2L4 11h5m5 0h6l-6-7z',
  tech:'M11 6Q6 3 2 4v14q5-1 10 2 5-3 10-2V4q-5-1-10 2v14M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
  map:'M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3zM8 2v17m8-14v17M4 14l4-4 5 5 5-6 2 2',
  goal:'M5 22V2m0 2q4-3 8 0t8 0l-3 5 3 5q-4 3-8 0t-8 0M2 22h7',
  plan:'M6 3h12v18H6zM3 3h18M3 21h18M9 8h6m-6 4h6m-6 4h3',
  menu:'M3 6h18M3 12h18M3 18h18M8 4v4m8 2v4M8 16v4',
  save:'M4 3h14l3 3v15H3V3zM8 3v6h8V3M7 21v-8h10v8',
  grain:'M6 22L18 5m-8 12q-7 0-7-6 6 0 7 6zm3-5Q7 11 8 5q5 1 5 7zm2-3q0-6 6-7 0 6-6 7zm-3 6q4-6 10-3-3 5-10 3zm-4 5q5-4 10-1-4 4-10 1z',
  cash:'M4 12a8.5 8.5 0 1017 0 8.5 8.5 0 10-17 0M10 9.5h5v5h-5zM8 2q-13 10 0 20',
  report:'M3 21h18M5 18v-6h3v6m3 0V8h3v10m3 0V4h3v14M4 9l7-6',
  sound:'M3 9h4l5-5v16l-5-5H3zM15 8q4 4 0 8m3-11q7 7 0 14',
  muted:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  help:'M2 12a10 10 0 1020 0 10 10 0 10-20 0M9 9a3 3 0 116 0c0 3-3 2-3 5M12 17v.3',
  close:'M5 5l14 14m0-14L5 19', next:'M7 4l8 8-8 8', prev:'M16 4l-8 8 8 8',
  down:'M4 8l8 8 8-8', full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  back:'M10 5l-7 6 7 6M4 11h10q7 0 7 8',
}
glyph.letters=glyph.diplomacy
glyph.saves=glyph.save
glyph.explore='M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M16 8l-2 6-6 2 2-6zM10 10l4 4M12 1v3m0 16v3M1 12h3m16 0h3'
glyph.relics='M3 10l3-6h12l3 6v10H3zM3 10h18M9 4l-2 6v10M15 4l2 6v10M10 10v4h4v-4'
glyph.quests='M6 3h12v19l-6-4-6 4zM4 3h16M8 10l3 3 5-6'
glyph.district=glyph.city
export const icon=(id,size=22)=>'<svg aria-hidden="true" class="icon" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyph[id]+'"/></svg>'
export const iconButton=(id,action,title)=>'<button class="round" data-act="'+action+'" title="'+title+'" aria-label="'+title+'">'+icon(id,19)+'</button>'
