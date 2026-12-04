export type SokobanSource = { kind: 'pack'; path: string; page: number } | { kind: 'puzzle'; id: number }
export const sokobanOrigin = 'https://www.sokobanonline.com'
export const defaultSokobanPage = sokobanOrigin + '/play/adventure/factory-i?page=3'

export function parseSokobanSource(input: string): SokobanSource {
  const value = input.trim()
  if (/^\d+$/.test(value)) {
    const id = Number(value)
    if (id < 1 || !Number.isSafeInteger(id)) throw Error('source')
    return { kind: 'puzzle', id }
  }
  const url = new URL(value.startsWith('/') ? value : value.includes('://') ? value : '/play/' + value, sokobanOrigin)
  if (!['www.sokobanonline.com', 'sokobanonline.com'].includes(url.hostname) || url.port || url.protocol !== 'https:' || url.username || url.password) throw Error('source')
  const displayPage = url.pathname.match(/\/page-(\d+)\/?$/)
  const path = url.pathname.replace(/\/page-\d+\/?$/, '').replace(/\/$/, '')
  const match = path.match(/^\/api\/v1\/(?:me\/)?puzzles\/(\d+)$/) || path.match(/^\/play\/(?:[\w-]+\/)+(\d+)(?:_[\w-]+)?$/)
  if (match && Number.isSafeInteger(+match[1]) && +match[1] > 0) return { kind: 'puzzle', id: +match[1] }
  const pack = path.match(/^\/(?:play|api\/v1\/packs\/by-path)\/([\w-]+(?:\/[\w-]+)*)$/)
  const page = url.searchParams.get('page') ?? displayPage?.[1] ?? '1'
  if (!pack || pack[1].length > 260 || !/^\d+$/.test(page) || +page < 1 || +page > 10000) throw Error('source')
  return { kind: 'pack', path: pack[1], page: +page }
}

export function sokobanPackApi(source: Extract<SokobanSource, { kind: 'pack' }>) {
  return '/api/v1/packs/by-path/' + source.path + '?page=' + source.page
}

export function sokobanExportBookmark(source: SokobanSource): string {
  // A bookmark runs on the site's own origin. Only puzzle metadata and board text go into the file.
  const args = source.kind === 'pack' ? { pack: source.path, page: source.page, path: sokobanPackApi(source) } : { id: source.id }
  const body = `
    if (!['https://www.sokobanonline.com','https://sokobanonline.com'].includes(location.origin)) {
      alert('请先打开 Sokoban Online，再点击此书签。 Open Sokoban Online first.'); return;
    }
    async function read(path) {
      const reply = await fetch(path, {credentials:'same-origin',redirect:'error'});
      if (!reply.ok) throw Error(String(reply.status));
      const result = await reply.json(); return result.data ?? result;
    }
    async function readLayout(id) {
      const member = '/api/v1/me/puzzles/' + id;
      for (const path of [member, '/api/v1/puzzles/' + id]) {
        try {
          const data = await read(path);
          const detail = data?.puzzle ?? data;
          if (typeof detail?.design === 'string' && detail.design.trim()) return detail;
        } catch (error) {
          if (path !== member || !['403','404'].includes(error.message)) throw error;
        }
      }
      throw Error('locked');
    }
    try {
      const rows = source.id ? [{puzzleid:source.id}] : (await read(source.path)).items;
      if (!Array.isArray(rows) || !rows.length || rows.some(x=>!Number.isSafeInteger(x.puzzleid)||x.puzzleid<1)) throw Error('请选择有具体关卡的包页。 Choose a pack page containing puzzles.');
      const output = {source:'sokobanonline',pack:source.pack,page:source.page,puzzles:[],skipped:[]};
      for (const row of rows) {
        const info = {puzzleid:row.puzzleid,name:row.name,position:row.position,puzzletype:row.puzzletype};
        try {
          const detail = await readLayout(row.puzzleid);
          output.puzzles.push({...info,name:detail.name||info.name,puzzletype:detail.puzzletype||info.puzzletype,design:detail.design});
        } catch(error) {
          if(error.message==='401') throw Error('请在网站登录后再点书签。 Sign in on the site and try again.');
          output.skipped.push({...info,reason:error.message});
        }
      }
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json'}));
      link.download='sokoban-'+(source.id||source.pack.split('/').join('-')+'-page-'+source.page)+'.json';
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      alert('已导出 '+output.puzzles.length+' 关，跳过 '+output.skipped.length+' 关。 Exported '+output.puzzles.length+', skipped '+output.skipped.length+'.');
    } catch(error) { alert('导出失败 / Export failed — '+error.message); }`
  return 'javascript:void(async(source)=>{' + encodeURIComponent(body) + '})(' + encodeURIComponent(JSON.stringify(args)) + ')'
}
