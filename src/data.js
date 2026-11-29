function daysAgo(days, hour, minute) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

function purchaseDateDaysAgo(days) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export const coffees = [
  {
    id: 1,
    name: 'Konga',
    roaster: 'Hyllie Bryggeri',
    process: 'Natural',
    roastLevel: 'Light',
    weight: 250,
    remaining: 184,
    price: 269,
    purchaseDate: purchaseDateDaysAgo(8),
    currency: 'SEK',
    status: 'active',
    notes: 'Blueberry, jasmine, peach',
    origins: [{ farm: 'Hambela Estate', country: 'Ethiopia', region: 'Guji' }],
  },
  {
    id: 2,
    name: 'La Esperanza',
    roaster: 'Kafa Coffee',
    process: 'Washed',
    roastLevel: 'Medium',
    weight: 250,
    remaining: 96,
    price: 235,
    purchaseDate: purchaseDateDaysAgo(5),
    currency: 'SEK',
    status: 'active',
    notes: 'Red apple, caramel, cacao',
    origins: [
      { farm: 'La Esperanza', country: 'Colombia', region: 'Cauca', sharePercent: 70 },
      { farm: 'El Paraiso', country: 'Colombia', region: 'Cauca', sharePercent: 30 },
    ],
  },
  {
    id: 3,
    name: 'Nyeri AA',
    roaster: 'Onda',
    process: 'Washed',
    roastLevel: 'Light',
    weight: 250,
    remaining: 32,
    price: 302,
    purchaseDate: purchaseDateDaysAgo(2),
    currency: 'SEK',
    status: 'active',
    notes: 'Blackcurrant, grapefruit, honey',
    origins: [{ farm: 'Kirimara Estate', country: 'Kenya', region: 'Nyeri' }],
  },
]

export const sessions = [
  { id: 1, coffeeId: 1, coffee: 'Konga', method: 'Drip coffee', dose: 18, water: 300, ratio: '1:16.7', time: '3:12', grindSetting: '24 clicks', rating: 9, date: 'Today, 08:42', createdAt: daysAgo(0, 8, 42), notes: 'Sweet and juicy with a crisp finish.' },
  { id: 2, coffeeId: 2, coffee: 'La Esperanza', method: 'Siphon', dose: 16, water: 220, ratio: '1:13.8', time: '2:05', grindSetting: '22 clicks', rating: 8, date: 'Yesterday, 17:18', createdAt: daysAgo(1, 17, 18), notes: 'Clean, chocolatey, slightly bright.' },
  { id: 3, coffeeId: 1, coffee: 'Konga', method: 'Drip coffee', dose: 20, water: 320, ratio: '1:16', time: '3:26', grindSetting: '26 clicks', rating: 7, date: 'Nov 27, 07:56', createdAt: daysAgo(2, 7, 56), notes: 'Good body, but a little sharp acidity.' },
  { id: 4, coffeeId: 3, coffee: 'Nyeri AA', method: 'Siphon', dose: 18, water: 240, ratio: '1:13.3', time: '2:31', grindSetting: '23 clicks', rating: 9, date: 'Nov 25, 12:10', createdAt: daysAgo(4, 12, 10), notes: 'Dense and syrupy; fruit forward.' },
]
