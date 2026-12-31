// Additional readings of the same tiles, with the same meaning and task.
// Each list belongs to one prompt. An inversion that works in a free
// transformation may be wrong when the cue requires a specific beginning.
export const sentenceOrders: Record<string, string[]> = {
  // Identification and position
  'Flickan som står där är vår dotter.': ['Vår dotter är flickan som står där.'],
  'Han satte sig bredvid mig på soffan.': ['Han satte sig på soffan bredvid mig.'],

  // The cue asks for a negative. A time, place or topic can come first.
  'Han ska inte jobba idag.': ['Idag ska han inte jobba.'],
  'Du får inte sitta här.': ['Här får du inte sitta.'],
  'Hon kan inte komma ikväll.': ['Ikväll kan hon inte komma.'],
  'De vill inte ta bussen.': ['Bussen vill de inte ta.'],
  'Jag behöver inte köpa kaffe.': ['Kaffe behöver jag inte köpa.'],
  'Vi ska inte flytta i år.': ['I år ska vi inte flytta.'],
  'Ni behöver inte vänta här.': ['Här behöver ni inte vänta.'],
  'Hon dricker inte kaffe.': ['Kaffe dricker hon inte.'],
  'Vi bor inte här.': ['Här bor vi inte.'],
  'Han jobbar inte idag.': ['Idag jobbar han inte.'],
  'De äter inte kött.': ['Kött äter de inte.'],
  'Bussen stannar inte här.': ['Här stannar inte bussen.', 'Här stannar bussen inte.'],
  'Du förstår inte frågan.': ['Frågan förstår du inte.'],
  'Katten sover inte nu.': ['Nu sover inte katten.', 'Nu sover katten inte.'],
  'Vi kommer inte ikväll.': ['Ikväll kommer vi inte.'],

  // Keep the requested tense or modal construction when changing focus.
  'Erik har hittat boken.': ['Boken har Erik hittat.'],
  'Jag har ätit lunch hemma.': ['Hemma har jag ätit lunch.'],
  'Hon har läst brevet.': ['Brevet har hon läst.'],
  'Vi har sett filmen.': ['Filmen har vi sett.'],
  'Jag har glömt biljetten.': ['Biljetten har jag glömt.'],
  'Jag har bott i Sverige.': ['I Sverige har jag bott.'],
  'Vi kan ta bussen.': ['Bussen kan vi ta.'],
  'Vi skulle vilja betala nu.': ['Nu skulle vi vilja betala.'],

  // These prompts allow a final adverb as well as a mid-sentence one.
  'Bussen har redan gått.': ['Bussen har gått redan.'],
  'Varje morgon väntar Erik länge på bussen.': ['Varje morgon väntar Erik på bussen länge.'],
  'Han äter ofta fisk.': ['Han äter fisk ofta.'],
  'Jag läser ofta tidningen.': ['Jag läser tidningen ofta.'],
  'Vi spelar ofta schack.': ['Vi spelar schack ofta.'],
};
