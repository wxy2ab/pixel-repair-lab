// Each numbered challenge has its own repeatable gameplay sequence.
// Free play omits the query parameter and keeps the template's original rules.
const campaignLevel = (() => {
  const value = new URLSearchParams(location.search).get('level');
  return /^(?:[1-9]|[1-4][0-9]|50)$/.test(value ?? '') ? Number(value) : null;
})();

function campaignRandom(level, salt) {
  let state = (Math.imul(level, 2654435761) ^ salt) >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
