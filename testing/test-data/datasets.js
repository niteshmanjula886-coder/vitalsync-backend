module.exports = {
  unicodeStrings: [
    'வணக்கம் வைட்டல்சிங்க்', // Tamil script
    'நடைப்பயிற்சி மற்றும் இதய துடிப்பு', // Tamil health phrase
    'Café & Résumé 2026',
    '  Trimmed Input  '
  ],
  invalidEmails: [
    '',
    '   ',
    'plainaddress',
    '@missingusername.com',
    'user@.com',
    'user@domain..com'
  ],
  heartRateBoundaries: [
    { value: 0, valid: false, label: 'zero' },
    { value: -10, valid: false, label: 'negative' },
    { value: 25, valid: false, label: 'below minimum' },
    { value: 30, valid: true, label: 'lower boundary' },
    { value: 72, valid: true, label: 'normal resting' },
    { value: 220, valid: true, label: 'upper boundary' },
    { value: 350, valid: false, label: 'above maximum' }
  ],
  spo2Boundaries: [
    { value: 0, valid: false },
    { value: -5, valid: false },
    { value: 40, valid: false },
    { value: 50, valid: true },
    { value: 98, valid: true },
    { value: 100, valid: true },
    { value: 105, valid: false }
  ],
  aiQueries: [
    { query: 'How is my heart rate and hydration today?', expectSuccess: true, id: 'valid_vitals' },
    { query: 'How to prevent fever?', expectSuccess: true, id: 'fever_prevention' },
    { query: 'What is a healthy sleep duration for adults?', expectSuccess: true, id: 'sleep_guidance' },
    { query: '', expectSuccess: false, id: 'empty_query' },
    { query: '   ', expectSuccess: false, id: 'whitespace_query' }
  ]
};
