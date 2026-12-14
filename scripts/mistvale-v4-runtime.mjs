// Shared engine for generated lessons and the frozen test. Training only
// leases the front generator's scratch chapter. No preselected book policy.
const modules=[
  'campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk','dusk-early','dusk-middle','dusk-finale',
  'units','creatures','abilities','heroes','studies','hero-ai','items','gear-advisor','pack-gear','scenarios','expeditions',
  'puzzles','economy','tactics','engine','operations','chronicles','tide','tide-ai','wild','missions','stories','library',
  'transport','domains','world','fog-chapters','fog','super-items','super-economy','super-invest','super-growth',
  'budget-weights','super-budget','duel-weights','super-duel','campaign-policy','search-weights','super-search','super-ai',
  'front-maps','strategy-field','strategy-value','q-company','q-company-model','v4-command','v4-policy'
]
for(const name of modules)await import('../games/mistvale/'+name+'.js')
export const M=globalThis.MV
export const dir=new URL('../training/mistvale/q-v4/',import.meta.url)
