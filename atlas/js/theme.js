// Colour is place: each town wears the glaze of its group from the original Atlas. Everything else is unglazed clay.
export const GLAZE = {
  night: { blue: '#2B5C9B', purple: '#66499B', green: '#246F56', orange: '#965326', yellow: '#755F1F', red: '#93414A', other: '#5A4F47', unknown: '#4A423C' },
  day: { blue: '#7FA6D6', purple: '#B09AD3', green: '#7DBEA0', orange: '#DDA06D', yellow: '#D2BA66', red: '#D88F92', other: '#A99F92', unknown: '#A99F92' }
};
export const MAP = {
  night: { out: '#141110', none: '#2A2523', edge: '#141110', rim: 'rgba(255,240,214,.10)', road: ['rgba(236,222,196,.62)', 'rgba(236,222,196,.44)', 'rgba(236,222,196,.30)', 'rgba(236,222,196,.20)', 'rgba(236,222,196,.14)'],
    metro: 'rgba(236,222,196,.45)', ink: '#F0E4CE', halo: 'rgba(20,17,16,.84)', soft: 'rgba(240,228,206,.62)', route: '#FFE7B0', casing: '#141110', you: '#58A9FF', edgePin: '#141110', inv: '#141110', hole: '#141110', lamp: '#F2B45C', onlamp: '#2A1808' },
  day: { out: '#B8AE9E', none: '#CBC2B3', edge: '#978B78', rim: 'rgba(255,250,240,.32)', road: ['rgba(250,244,232,.96)', 'rgba(250,244,232,.8)', 'rgba(250,244,232,.6)', 'rgba(250,244,232,.44)', 'rgba(250,244,232,.32)'],
    metro: 'rgba(60,50,40,.45)', ink: '#211C16', halo: 'rgba(222,213,198,.88)', soft: 'rgba(33,28,22,.68)', route: '#211C16', casing: '#EDE5D6', you: '#0C5FC2', edgePin: '#211C16', inv: '#EDE5D6', hole: '#EDE5D6', lamp: '#8A4208', onlamp: '#FBE9CB' }
};
export const PIN = { // brighter than the glaze, so a supplier reads on its own tile
  night: { blue: '#6BA6F5', purple: '#BE9FF0', green: '#58CDA1', orange: '#F5A06A', yellow: '#E2C363', red: '#F08C90', other: '#C9BCA8', unknown: '#C9BCA8' },
  day: { blue: '#1F5FB0', purple: '#6A45AE', green: '#17694A', orange: '#9A4610', yellow: '#745805', red: '#A02F35', other: '#4F463A', unknown: '#4F463A' }
};
