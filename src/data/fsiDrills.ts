// Original Swedish and English lines from the FSI library. Each entry
// selects a zero-based row, a focus span and a teaching note. Grammar
// gaps can include English context when the translation is ambiguous.
export const fsiDrills: Record<string, [number, string, string, string?][]> = {
  'grammar:articles': [
    [41, 'ett', 'Use “ett” with “glas”. Here “mjölk” tells you what the glass contains.'],
  ],
  'grammar:verb-on': [
    [493, 'på', '“Titta på” means “look at”. Here “våningen” means the apartment they want to see.'],
  ],
  'grammar:present': [
    [595, 'stannar', 'Use “stannar” from “stanna” for a regular stop on the bus route.'],
  ],
  'grammar:definite': [
    [167, 'kaffet', 'The speaker asks about a particular coffee. Add -t to “kaffe” for the definite form.'],
  ],
  'grammar:negative': [
    [69, 'inte', 'The short pronoun “mig” comes before “inte” here. “Inte alls” means “not at all”.'],
  ],
  'grammar:adjectives': [
    [407, 'trevligt', '“Hotell” takes “ett”, so “trevlig” needs -t even after “är”.'],
  ],
  'grammar:direction': [
    [91, 'till', '“Till” marks the destination after “gå”. Here Mr Berg wants to reach the station.'],
  ],
  'grammar:possessives': [
    [625, 'mitt', 'Use “mitt” with “ett kontor”. Leave “kontor” in its basic form after “mitt”.'],
  ],
  'grammar:modal': [
    [151, 'stanna', '“Ska” carries the tense. The following action uses the infinitive “stanna” without “att”.'],
  ],
  'grammar:plural': [
    [593, 'dagar', 'One day is “en dag”. After “sju”, add -ar to make the plural “dagar”.'],
  ],
  'grammar:questions': [
    [657, 'Vilken', '“Dag” takes “en”, so choose “vilken”. Keep “vilken dag” together before the verb.'],
  ],
  'grammar:objects': [
    [122, 'honom', 'The subject “jag” knows someone. Use “honom”, the object form of “han”, for that person.'],
  ],
  'grammar:time': [
    [155, 'i', '“I höst” means this coming autumn here. Use “på hösten” to talk about autumn in general.'],
  ],
  'grammar:verb-pairs': [
    [332, 'om', '“Tycker om” means “like”. Here the thing you like, “restaurangen”, comes before “som”.'],
  ],
  'grammar:home': [
    [154, 'dit', '“Reser” describes motion towards a place. Use “dit” for going there and “där” for being there.'],
  ],
  'grammar:existence': [
    [386, 'finns', '“Det finns” introduces a restaurant. The rest of the sentence tells us where to find it.'],
  ],
  'grammar:frequency': [
    [825, 'alltid', 'Place “alltid” after the past-tense verb “ringde”, before “hem”.'],
  ],
  'grammar:past': [
    [556, 'kostade', 'Add -de to “kosta” to get “kostade”. Compare the present form “kostar”.'],
  ],
  'grammar:perfect': [
    [1092, 'studerat', '“Har” takes “studerat”, even with “också” between the two verbs.'],
  ],
  'grammar:joining': [
    [123, 'när', '“När” links his visit to the time he can stay longer. The subject “han” follows “när”.'],
  ],
  'grammar:comparison': [
    [969, 'än', '“Längre” compares the two distances. Use “än” before the second destination.'],
  ],
  'grammar:relative': [
    [272, 'som', '“Som” refers to your aunt and acts as the subject of “var lärare”.'],
    [338, 'som', '“Som arbetar här” tells you which girl. The main verb “är” comes after the whole description.'],
    [342, 'som', '“Som” takes the place of “båten” in the clause telling us where the boat is.'],
    [336, 'som', '“Vi” did the booking. “Som” refers to the room we booked and can be left out here.'],
  ],
  'grammar:ownership': [
    [535, 'sin', 'The armchair belongs to Erik, the subject. Use “sin” with “en fåtölj”.', 'The chair belongs to Erik.'],
    [539, 'sitt', 'Several people own one house. The ett-word “hus” takes “sitt”.', 'It’s their own house.'],
    [532, 'sina', 'Lars and Lena are talking about their own children. The plural “barn” calls for “sina”.'],
    [529, 'hans', 'The dog belongs to another man. “Sin hund” would refer to the subject’s own dog.'],
    [557, 'sin', 'The lunch is Ingrid’s own. Use “sin” after “på” because “lunch” takes “en”.', 'It’s Ingrid’s own lunch.'],
  ],
  'grammar:definite-adjectives': [
    [672, 'stora', 'With “den” and “boken”, use the adjective ending -a. Compare “en stor bok”.'],
    [675, 'lediga', 'The taxi is available. “Ledig” becomes “lediga” in “den lediga taxin”.'],
    [685, 'lilla', 'For one specific restaurant, “liten” becomes “lilla” after “den”.'],
    [687, 'små', '“De” and “barnen” show the plural. For several children, use “små” instead of “lilla”.'],
    [688, 'det', '“Brev” takes “ett”, so its definite phrase with an adjective starts with “det”.'],
  ],
  'grammar:position-verbs': [
    [703, 'ligger', 'Use “ligger” to ask where a building or place is located.'],
    [710, 'lägger', 'Lena moves the books onto the table. After that, the books “ligger” there.'],
    [712, 'sitter', '“Sitter” describes a seated position. “Sätter sig” would mean sitting down.'],
    [711, 'står', 'Use “står” for a train standing still at the station.'],
  ],
  'grammar:reflexive': [
    [1028, 'sig', '“Lade sig” means he lay down. The pronoun points back to “Pappa”.'],
    [1033, 'er', '“Lägga sig” can mean going to bed. Change “sig” to “er” with “ni”.'],
    [1044, 'oss', 'With “vi”, the phrase “skynda sig” becomes “skynda oss”.'],
  ],
  'grammar:before': [
    [1069, 'Före', '“Teatern” is a noun. “Före teatern” places the meal before the theatre visit.'],
    [1073, 'innan', 'Use “innan” before the full clause “han åt frukost”.'],
    [1174, 'före', '“Före åtta” puts the arrival earlier than eight o’clock. A time follows “före” directly.'],
    [1042, 'innan', '“Hon gick ut” has its own subject and verb. Use “innan” to introduce it.'],
  ],
  'grammar:time-expressions': [
    [1156, 'om', '“Om två dagar” tells us when he’ll return, counting forwards from now.'],
    [1151, 'sedan', '“För en timme sedan” means one hour ago. Put “sedan” after the length of time.'],
    [1166, 'på', '“Inte sett henne på tre år” tells us how long it’s been since the last meeting.'],
    [1173, 'på', '“På tio minuter” is the time it took to complete the walk to the station.'],
    [1152, 'för', 'To say how long ago Bill lived there, put “för” before “flera år” and “sedan” after it.'],
    [1172, 'på', '“På en månad” means he finished writing the book in one month.'],
  ],
  'grammar:location': [
    [1344, 'i', 'The book is inside the drawer, so say “i lådan”.'],
    [1349, 'hos', '“Hos Eva” means at Eva’s place. Follow “hos” with the person.'],
    [1372, 'på', 'The flowers are on the surface of the table. Use “på bordet”.'],
    [1347, 'på', 'Use “på” for a place on an island, as in “på en ö”.'],
    [1352, 'hos', 'Use “hos” for an appointment when you name the professional, here the dentist.'],
  ],
  'grammar:positions': [
    [1340, 'framför', '“Framför” puts the table in front of the sofa. Compare “bakom”, behind.'],
    [1341, 'bakom', '“Bakom” means behind. It takes the object form “mig” here.'],
    [1342, 'bredvid', '“Bredvid” puts the lamp next to the chair.'],
    [1385, 'mellan', 'Use “mellan” before the two names and “och” between them.'],
    [1361, 'under', 'The dog is below the table. The preposition “under” goes before “bordet”.'],
  ],
  'grammar:subordinate': [
    [1398, 'alltid', 'In the clause starting with “att”, place “alltid” before “har”.'],
    [1403, 'aldrig', '“Eftersom” introduces a reason. Put “aldrig” before “träffas” inside that clause.'],
    [1411, 'alltid', 'Compare “ni är alltid hemma” with the order after “att”, “ni alltid är hemma”.'],
  ],
  'grammar:opinions': [
    [1524, 'tänker', '“Tänker” followed by the infinitive “stanna” expresses her plan for the evening.'],
    [1528, 'tror', 'Jan is making a prediction. Use “tror” when you believe something will happen.'],
    [1530, 'Tycker', 'The question asks for George’s opinion of how difficult Swedish is. Use “tycker”.'],
    [1527, 'tänker', '“Tänker på” tells us what’s on the speaker’s mind. Here it’s something Mum used to say.'],
  ],
  'sentence:relative-som': [
    [341, 'som står', '“Som står där” describes “flickan”. The verb “är” connects the girl and “vår dotter”.'],
    [910, 'som ni bodde', '“Ni” is the subject of “bodde”. Keep the second “i” at the very end.'],
    [1422, 'som du träffade', '“Som du träffade igår” adds a detail about the cousin. The main verb “kan” follows it.'],
  ],
  'sentence:time-first': [
    [573, 'flyttar vi', '“Idag” takes the first position, so “flyttar” comes before “vi”.'],
    [1062, 'ringde det', '“Då” takes the first position. Put “ringde” before “det”.'],
  ],
  'sentence:negative-auxiliary': [
    [830, 'har inte hört', '“Inte” goes between the helping verb “har” and the action “hört”.'],
    [1047, 'orkar inte gå', '“Orkar” is about having the energy to do something. Put “inte” before “gå”.'],
  ],
  'sentence:present-perfect': [
    [566, 'har hittat', 'Keep “har” in the present and change “hitta” to “hittat”.'],
    [569, 'Har du väntat', 'In a question “har” comes first. The subject “du” goes before “väntat”.'],
    [1498, 'har redan gått', '“Har redan gått” is the usual order for “has already left”. In speech you may also hear “gått redan”.'],
  ],
  'sentence:subordinate-order': [
    [1400, 'inte kör', '“Han kör inte” becomes “att han inte kör” in the reported statement.'],
    [1401, 'inte kan köra', 'After “att han”, place “inte” before the helping verb “kan”.'],
    [1402, 'inte tycker om', 'The negative comes before the verb in the clause introduced by “att”.'],
  ],
  'sentence:before-phrases': [
    [1072, 'innan det började', 'Use “innan” before “det började regna”, which has its own subject and verb.'],
    [1077, 'innan han sade', '“Innan” joins the two actions. The second “han” comes before “sade”.'],
  ],
  'sentence:adverb-inversion': [
    [577, 'väntar Erik länge', 'The phrase “varje morgon” takes one place. The verb “väntar” follows it, before the subject “Erik”.'],
  ],
  'sentence:reflexive-action': [
    [1370, 'satte sig', '“Satte sig” describes sitting down. “Mig” names the person he sat next to.'],
    [1023, 'tvättade mig', 'Both actions refer back to “jag”, so use “mig” after each verb.'],
  ],
  'sentence:conditional-requests': [
    [494, 'skulle ni vilja', '“När” comes first, then “skulle”, the subject “ni” and the infinitive “vilja”.'],
  ],
  'sentence:subject-first': [
    [506, 'köper', '“Han” is the buyer. Put “köper” next, then the whole phrase “en ny bil”.'],
  ],
  'sentence:yes-no': [
    [501, 'Vill ni', 'Move “vill” ahead of “ni” to ask the group. Keep “komma” after “ni”.'],
  ],
  'sentence:question-words': [
    [40, 'Vad vill du', '“Vad” asks what the person wants. Put “vill” before “du” and finish with “ha att dricka”.'],
  ],
  'sentence:negative-statement': [
    [377, 'kan inte hitta', '“Men” links this to the previous thought. “Inte” goes after “kan” and before “hitta”.'],
  ],
  'sentence:two-verbs': [
    [361, 'måste gå', '“Måste” expresses necessity. Follow it directly with “gå”, the basic form of the verb.'],
  ],
  'sentence:adverb': [
    [970, 'smakar alltid', '“Alltid” goes after “smakar” and before “bättre”. The part starting with “när” tells us when.'],
  ],
  'sentence:place-first': [
    [598, 'tycker man om', '“I Amerika” fills the first position. Put “tycker” next, then the subject “man”, then “om”.'],
  ],
  'sentence:there-is': [
    [585, 'Det finns', '“Det finns” works for both one hotel and many. Put “många hotell” before the location.'],
  ],
  'sentence:pronominal-object': [
    [94, 'ge dig', '“Dig” is the person receiving the coffee. Put the recipient right after “ge”, then add the gift.'],
  ],
  'sentence:polite-questions': [
    [48, 'Kan jag få', '“Kan jag få” is a polite way to order. The subject “jag” sits between the two verbs.'],
  ],
  'sentence:verb-partner': [
    [1526, 'tänker på', '“Tänka på” means to think about something. The thing you ask about is “vad”, so “på” stays at the end.'],
  ],
  'sentence:motion': [
    [114, 'kommer hit', 'They are moving towards the speaker, so use “hit”. Once they arrive, they are “här”.'],
  ],
  'sentence:possessive': [
    [1351, 'våra vänner', '“Vänner” is plural, so “vår” becomes “våra”. Keep the noun in the form “vänner”.'],
  ],
  'sentence:time-and-place': [
    [1043, 'till Lund imorgon', '“Till Lund” gives the destination. Put “imorgon” after it to say when Johan plans to go.'],
  ],
  'sentence:past-time': [
    [571, 'träffade hon', '“Flyttade” and “träffade” are both in the past. The whole “när” clause comes first, so “träffade” precedes “hon”.'],
  ],
  'sentence:place-or-move': [
    [615, 'står', 'The English starts with the sofa, so use “Soffan står …”. Starting with “I vardagsrummet” puts the room first instead.'],
  ],
};
