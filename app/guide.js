// Explanations use lesson titles as keys so reordering topics preserves the links.
const guide = {
"Gender and number": "Learn a noun together with its article, for example la mesa (the table). Gender is a grammatical class, even for objects. The ending gives a clue, but el día is masculine despite its -a. To describe several small tables, change all three parts of la mesa pequeña to las mesas pequeñas. An adjective such as grande keeps the same form for both genders but still changes for number: los libros grandes.",
"Present tense and subjects": "An infinitive is the dictionary form, such as hablar (to speak). Remove -ar to find the stem habl-. Choose the ending for the speaker: yo hablo, tú hablas, él/ella/usted habla, nosotros hablamos, vosotros habláis, ellos/ustedes hablan. In most of Latin America use ustedes for plural 'you'. Say Hablo francés to mean I speak French. Include yo when contrasting yourself with somebody else.",
"Ser and estar": "English uses 'be' for several jobs. When identifying someone, choose ser: Soy Julia (I’m Julia). For the state someone is in, choose estar: Estoy cansada (I’m tired). Both can take the same adjective with different meanings. Es aburrido means he is boring. Está aburrido means he is bored. Think about what you are describing instead of guessing how long it lasts.",
"Plans with ir a": "Only the first verb changes with the subject. Start with voy, vas, va, vamos, vais or van, then add a and the dictionary form of the action. Vamos a comer means we’re going to eat. To make it negative, put no before the whole group: No vamos a comer aquí (we aren’t going to eat here). Keep a even when the next verb starts with a vowel.",
"Direct object pronouns": "Find the thing the action affects. In Leo el libro (I read the book), el libro is the object. Replace it with masculine singular lo: Lo leo. For la carta use la, for los mensajes use los and for las cartas use las. With a following infinitive, you can say Lo quiero leer or Quiero leerlo. Both mean I want to read it.",
"Preterite or imperfect?": "Imagine a scene and then something that interrupts it. Llovía cuando llegué means it was raining when I arrived. Llovía gives the background. Llegué advances the story. Duration alone does not decide the tense. Viví allí diez años presents the whole ten years as finished, while Vivía allí describes where I was living at the time.",
"Wishes with que": "The subjunctive is a verb form that can present an action as wanted rather than stated as a fact. In Quiero que hables (I want you to speak), I do the wanting and you do the speaking. To form regular present subjunctives, start from the present yo form, drop -o and switch the ending vowel: hablo → hable, como → coma. Add -s for tú.",
"Imagined conditions": "First decide how realistic the speaker makes the condition sound. Si tengo tiempo, iré leaves the possibility open. Si tuviera tiempo, iría imagines having time. Tuviera comes from tuvieron with -ron replaced by -ra. Iría comes from ir plus -ía. Put the conditional in the consequence, keeping the si clause in the subjunctive.",
"Se and passive agreement": "Start from Venden libros (they sell books). To leave the seller unnamed and focus on the goods, write Se venden libros. Libros now controls the plural verb. Compare Se busca a los testigos (witnesses are being sought). The personal a marks an object in an impersonal construction, so busca remains singular.",
"Concession with aunque": "A concession acknowledges a possible obstacle and says what happens anyway. Aunque está lejos, iremos tells the listener that the place is far away. Aunque esté lejos, iremos makes the distance beside the point. The speaker may know exactly how far away it is. The subjunctive can signal that the information is already shared.",
"Past conditions with present results": "Draw two points in time. At the earlier one imagine a different event, using hubiera or hubiese plus a participle. At the later one describe today’s consequence: Si hubiera aceptado, ahora viviría en Lima (if I had accepted, I would now live in Lima). For a finished past consequence use habría vivido instead.",
"Topic and emphasis": "The topic is the item the listener is already thinking about. If someone asks about the keys, Las llaves, las dejé aquí establishes that topic and resumes it with las. If someone asks what you left here, Dejé las llaves aquí can answer directly. In speech, stress and pauses help distinguish the two readings.",
"Future subjunctive in legal writing": "Recognize the pattern by starting from the third-person plural preterite. Replace -ron in hicieron with -re to get hiciere. In a clause like quien lo hiciere, the writer means whoever should do it. A modern paraphrase is quien lo haga. With si, a modern equivalent of si lo hiciere is si lo hace.",
"Verb in second position": "The finite verb is the part that changes with the subject. In Ich lerne heute Deutsch, lerne is finite. Move the time phrase to the front and the subject moves behind the verb: Heute lerne ich Deutsch. Even a long opening such as Am Ende der Woche counts as just one unit. In yes-or-no questions the verb comes first: Lernst du Deutsch?",
"The accusative article": "Case tells you what job a noun does. Start with Der Mann sieht den Hund (the man sees the dog). The person doing the seeing takes nominative der. The dog being seen takes accusative den. Swap the roles to get Der Hund sieht den Mann. The same change appears in ein → einen and mein → meinen for masculine objects.",
"Perfect tense with sein": "The perfect has a helper and a participle. Change the helper to match the subject: ich bin, du bist, er ist, wir sind, ihr seid, sie sind. Keep gegangen unchanged. With a destination in the middle you get Du bist nach Berlin gefahren (you went to Berlin). Most other verbs take haben, as in Ich habe gearbeitet.",
"Separable prefixes": "Treat aufstehen as a single dictionary entry meaning to get up. In a main statement, conjugate stehen and leave auf at the far end: Du stehst früh auf. When a modal like müssen occupies the finite position, the full infinitive goes to the end. In the perfect, ge fits between the two pieces: aufgestanden.",
"Reasons with weil": "Begin with two statements: Ich bleibe zu Hause. Ich bin krank. Introduce the reason with weil and send bin to the end: Ich bleibe zu Hause, weil ich krank bin. If the reason comes first, the whole clause fills the first slot of the main sentence: Weil ich krank bin, bleibe ich zu Hause.",
"Relative pronouns": "A relative clause adds information about a noun. Combine Ich kenne die Frau and Ich helfe der Frau. The noun is feminine, and helfen requires the dative, so write Ich kenne die Frau, der ich helfe. The article die in the main clause does not determine the relative pronoun’s case. Enclose an inserted relative clause in commas.",
"Passive events and states": "Compare Jemand repariert das Rad (someone repairs the bike) with Das Rad wird repariert. The object becomes the grammatical subject and the worker can be left out. After the repair you can say Das Rad ist repariert. To put the event in the past, change the helper: Das Rad wurde repariert.",
"Unreal conditions": "Set up an imagined situation with wenn. Put its finite verb last: Wenn ich reich wäre (if I were rich). The whole condition fills the first position, so the result begins with the finite verb: würde ich reisen (I would travel). With haben and sein the shorter hätte and wäre are especially common.",
"Reported speech": "Start from the quoted sentence Ich bin müde. Reporting it about someone else changes both the viewpoint and the verb: Sie sagt, sie sei müde. In the plural the Konjunktiv I form may look just like an ordinary indicative. Writers often choose Konjunktiv II to make the reporting clear: Sie sagten, sie hätten Zeit.",
"Expanded participles": "Unpack the phrase by finding the final noun first. In der von Anna geschriebene Brief, Brief is the noun and geschriebene describes it. Von Anna tells you who wrote it. Expand the phrase into der Brief, den Anna geschrieben hat. To build it back up, put the modifiers before the participle and add the adjective ending.",
"Modal verbs and reported claims": "Ask whose evidence is being presented. In Sie soll die Stadt verlassen haben, other people report her departure. In Sie will die Stadt verlassen haben, she says so herself. The perfect infinitive verlassen haben places the departure earlier than the claim. With the simple infinitive, Sie will gehen usually means she wants to go.",
"The substitute infinitive": "Compare Ich habe das gewollt with Ich habe gehen wollen. When wollen governs gehen, the ordinary participle gewollt gives way to the infinitive wollen. Now add dass. The auxiliary goes before the pair: dass ich habe gehen wollen. Read the final three verbs together as one perfect-tense unit.",
"Present simple": "Use this tense for habits or general facts. Start with the dictionary form: I work, you work, we work, they work. With one person described as he or she, add -s. Use -es after endings such as -sh: she washes. For a negative, use doesn’t with the base form: She doesn’t work here. The helper carries the agreement.",
"Questions with be": "Find the form of be in the statement. In They are at home, it is are. Put it first: Are they at home? Keep the remaining words in place. For a question about location, add where and remove the answer: Where are they? A short positive answer repeats the verb: Yes, they are.",
"Questions with did": "Start from She bought a ticket. In a question, did carries the past tense, leaving buy in its dictionary form: Did she buy a ticket? Place a question word before did to ask about the object: What did she buy? If the question word itself is the subject, keep the past verb: Who bought a ticket?",
"Simple past or present perfect?": "A finished time such as yesterday normally calls for the simple past: I lost my keys yesterday. To emphasize the present problem you can say I’ve lost my keys. The contraction means I have. Use has with he, she or it and learn irregular participles separately, for example write → wrote → written.",
"Defining relative clauses": "A defining clause narrows down which person or thing you mean. In The student who called left a message, who does the calling, so keep it. In The student who I called was away, I do the calling and who is the object. You can shorten this to The student I called was away. Defining clauses usually have no surrounding commas.",
"Open conditions": "Divide the sentence into a condition and a consequence. Even if the event is tomorrow, use a present verb after if: If she arrives early, we’ll eat together. The consequence can also be an instruction: If she arrives early, call me. Reverse the order and usually omit the comma: Call me if she arrives early.",
"Past counterfactuals": "Start with what actually happened: I missed the bus, so I was late. Reverse the first event with had and a participle. Then imagine the result with would have: If I had caught the bus, I would have arrived on time. Use might have when the imagined outcome is less certain.",
"Passive reporting": "Take People believe the painting was stolen. Move the painting to the subject position and make believe passive: The painting is believed… The theft came before the belief, so finish with to have been stolen. For a situation at the same time as the belief, use a simple infinitive: The painting is believed to be genuine.",
"Negative inversion": "Begin with I had never heard that song. Front never for strong emphasis, then place had before I: Never had I heard that song. When only a lexical verb is present, supply do, does or did. In Not until dawn did we leave, the inversion belongs in the main clause after the entire opening phrase.",
"Cleft sentences": "Start with Maya sent the report on Friday. To correct the identity of the sender, place Maya between It was and who: It was Maya who sent the report on Friday. To correct the date instead, say It was on Friday that Maya sent the report. The remaining information is presented as already understood.",
"Formal conditional inversion": "Start from If I had known, I would have stayed. Remove if and move the first auxiliary in front of I: Had I known, I would have stayed. In a negative clause, leave not after the subject: Had I not known… Related inversions include Were I to leave and Should you need help.",
"Ellipsis in comparisons": "Restore the missing words to check the meaning. She trusts Leo more than I do expands to more than I trust Leo. If you mean that she trusts Leo more than she trusts you, say more than she trusts me. An auxiliary also preserves a change in tense: She works harder now than she did last year.",
"Vowel harmony": "Look inside the stem before adding a suffix. Back vowels include a, á, o, ó, u and ú. Front vowels include e, é, i, í, ö, ő, ü and ű. A clear back-vowel stem gives boltban (in a shop), a front-vowel stem gives kertben (in a garden). Mixed stems and some i-only words need extra attention. Learn híd with hídban.",
"Nouns after numbers": "Hungarian normally marks the quantity once. To say three houses, put három before the singular ház: három ház. The same principle applies after sok (many) and néhány (a few). A case ending can still attach: három házban means in three houses. Without the number, házak means houses.",
"Destination or location?": "Ask hol? (where?) for a location, hová? (to where?) for a destination and honnan? (from where?) for an origin. Compare a boltban, a boltba and a boltból: in, into and out of the shop. With a front-vowel noun the set changes to kertben, kertbe and kertből.",
"The object ending": "Find what is being read, eaten or requested. In Könyvet olvasok (I’m reading a book), könyv takes a linking e and then -t. In Almát eszem (I’m eating an apple), alma lengthens its final vowel before -t. Learn the object form alongside each new noun because the linking vowel can vary.",
"Definite conjugation": "Look at the object before choosing the verb ending. In Látok egy kutyát (I see a dog), the dog is indefinite. In Látom a kutyát (I see the dog), it is identifiable. Both objects carry -t. The change from -ok to -om signals the difference on the verb. A proper name also normally selects the definite form: Látom Annát.",
"Verbal prefixes in negatives": "A prefix can add direction or mark an action as reaching its endpoint. In Elolvasom a könyvet, el suggests reading the book through. To negate the action, put nem before the finite verb and move the prefix after it: Nem olvasom el a könyvet. Write the separated prefix as its own word.",
"Hypothetical conditions": "Ha introduces the condition. Add a conditional marker such as -né- to the verb and choose the personal ending. Compare olvasok (I read) with olvasnék (I would read). For 'if I were' use ha lennék. To imagine the past, use a past verb followed by volna: Ha tudtam volna (if I had known).",
"Possession with van": "Start with the item owned. A könyvem means my book, with -em marking the possessor. Van egy könyvem means I have a book. To stress who has it, add nekem: Nekem van egy könyvem. For a plural possession use vannak, as in Vannak könyveim (I have books).",
"Contrastive focus": "Ask Ki írta meg a levelet? (Who wrote the letter?). The answer replaces ki with Anna immediately before írta. Compare Anna megírta a levelet, a neutral statement about what Anna did. In Anna írta meg a levelet the position singles Anna out from other possible writers.",
"Personal infinitives": "The impersonal verb kell stays fixed. The person responsible for the action appears on the infinitive. Compare mennem kell (I must go), menned kell (you must go) and mennünk kell (we must go). An explicit dative pronoun can add emphasis: Nekem kell mennem means it’s me who has to go.",
"Scope of negation": "To see which part is being denied, supply a correction. Nem Anna írta meg, hanem Péter corrects the identity of the writer. Anna nem írta meg denies that Anna completed the writing. Moving nem changes which alternatives a listener expects. Read the sentence aloud and stress the corrected element.",
"Concessive repetition": "The paired clauses deliberately leave a variable open. In Kerül, amibe kerül, the amount is unspecified and the decision holds for any price. The form of the connecting word follows the verb’s requirements: kerül valamibe means to cost some amount. A related pattern is Lesz, ami lesz (whatever happens)."
}

// Additional topics carry their short and extended readings together.
function addLesson(language, level, title, rule, phrase, translation, explanation){
  library[language][level].push([title,rule,phrase,translation])
  guide[title]=explanation
}
addLesson("es","A1","Questions and negatives",
  "Put no before the conjugated verb to negate a statement. Use opening and closing question marks. Question words such as qué, dónde and cuándo carry an accent.",
  "¿Dónde vives? No vivo aquí.","Where do you live? I don’t live here.",
  "Begin with Vives aquí (you live here). For a yes-or-no question you can keep the same words and change the intonation: ¿Vives aquí? To ask for a place, replace aquí with dónde and move it to the front. If a pronoun comes before the verb, put no before both: No lo sé (I don’t know).")
addLesson("es","A2","Reflexive verbs",
  "Use me, te, se, nos, os or se when the subject acts on itself. Place the pronoun before a conjugated verb or attach it to the infinitive.",
  "Me levanto a las siete.","I get up at seven.",
  "A dictionary entry such as levantarse includes se to signal a pronoun. Remove se, conjugate levantar for the subject, then choose the matching pronoun. Yo gives me levanto and nosotros gives nos levantamos. After querer you can say Quiero levantarme or Me quiero levantar.")
addLesson("es","B1","Por and para",
  "Use por for many causes, routes and exchanges. Use para for goals, recipients and deadlines. Think about the relationship between the two ideas.",
  "Pasé por el centro para comprar pan.","I went through the centre to buy bread.",
  "Ask whether the phrase explains what prompted an action or what it aims to achieve. Lo hice por miedo means fear caused me to act. Lo hice para ayudar means my purpose was to help. With a recipient, use para: Es para ti (it’s for you). With an exchange, use por: Pagué diez euros por ello.")
addLesson("es","B2","Two object pronouns",
  "Put the indirect object before the direct object. Replace le or les with se immediately before lo, la, los or las.",
  "Se lo expliqué a Marta.","I explained it to Marta.",
  "Start with Expliqué el problema a Marta. El problema is the thing explained, so replace it with lo. Marta receives the explanation, so her pronoun would normally be le. The pair le lo becomes se lo. Keep a Marta if the listener might otherwise be unsure who received the explanation.")
addLesson("es","C1","Reported time and viewpoint",
  "After a past reporting verb, adjust tense and time expressions to the reporting viewpoint. A future seen from the past often becomes a conditional.",
  "Dijo que volvería al día siguiente.","She said she would return the following day.",
  "Imagine hearing Volveré mañana on Monday. Retelling it on Friday, mañana would now mean Saturday. Use al día siguiente to keep the reference to Tuesday. Volvería keeps the event in the future relative to Monday. A fact still true at reporting time can remain in the present.")
addLesson("es","C2","Alternating moods after quizá",
  "With preverbal quizá or tal vez, both indicative and subjunctive are possible. The indicative can present a conjecture more assertively. Context and register also shape the choice.",
  "Quizá tiene razón. Quizá tenga razón.","Perhaps she’s right.",
  "Compare a speaker tentatively accepting a conclusion, Quizá tiene razón, with one holding it open, Quizá tenga razón. The forms alone do not measure certainty on a fixed scale. Position matters too. After the verb, as in Tiene razón, quizá, the speaker has already framed the statement as an assertion.")
addLesson("de","A1","Negation with kein and nicht",
  "Use kein with an indefinite noun or a bare noun. Use nicht to negate a quality, action or specific element. Give kein the ending required by gender and case.",
  "Ich habe kein Auto. Das Auto ist nicht neu.","I have no car. The car isn’t new.",
  "Take Ich habe einen Hund. To deny having a dog, replace einen with keinen: Ich habe keinen Hund. In Der Hund ist müde you are describing a particular dog. Negate the quality by putting nicht before müde. The noun and its article stay unchanged.")
addLesson("de","A2","Dative after prepositions",
  "Use the dative after mit, nach, aus, zu, von, bei and seit. The definite articles are dem, der, dem and plural den.",
  "Mit dem Zug fahre ich zu meiner Schwester.","I travel to my sister’s by train.",
  "Find the preposition first. Mit controls the case of the following noun. Der Zug becomes mit dem Zug, die Bahn becomes mit der Bahn. In the plural add -n to the noun when possible: mit den Kindern. An existing -n or a plural in -s usually needs no extra letter.")
addLesson("de","B1","Location and direction",
  "With two-way prepositions such as in, auf and unter, choose dative for location and accusative for a change of position toward a destination.",
  "Ich laufe im Park. Ich laufe in den Park.","I run in the park. I run into the park.",
  "Both sentences involve movement. Ask whether the park is where the running takes place or where the runner ends up. In the first case, in dem contracts to im. In the second, der Park becomes den Park. Apply the same reasoning to auf dem Tisch and auf den Tisch.")
addLesson("de","B2","Infinitive clauses with um … zu",
  "Use um … zu plus an infinitive to state a purpose when the same person performs both actions. Use damit with a finite verb when the actors differ.",
  "Ich lerne Deutsch, um in Wien zu arbeiten.","I’m learning German to work in Vienna.",
  "Identify who is learning and who will work. If both are ich, say um in Wien zu arbeiten. If a parent works so that a child can study, use Ich arbeite, damit mein Kind studieren kann. For separable infinitives insert zu between prefix and stem, as in aufzustehen.")
addLesson("de","C1","Paired comparisons",
  "Je introduces a comparative clause with the finite verb last. Desto or umso starts the corresponding comparison in the main clause.",
  "Je länger ich warte, desto unruhiger werde ich.","The longer I wait, the more restless I become.",
  "Build the two changes separately: Ich warte länger and Ich werde unruhiger. Introduce the first with je länger and move warte to the end. In the second, desto unruhiger occupies the opening position, so werde immediately follows the comparative phrase.")
addLesson("de","C2","Concession without wenn",
  "A verb-first clause with auch or noch so can concede an obstacle. A following main clause may reinforce the contrast with doch.",
  "Mag der Weg auch lang sein, wir gehen weiter.","However long the road may be, we keep going.",
  "First read the opening as Auch wenn der Weg lang ist (even if the road is long). Mag introduces a concession here. The following independent statement explains why the obstacle does not change the outcome. This compact form often gives a speech or written argument a formal tone.")
addLesson("en","A1","A, an and the",
  "Use a or an to introduce one countable thing. Use the when the listener can identify it. Choose a or an by the next sound.",
  "I saw a bird. The bird was blue.","",
  "On first mention the listener does not know which bird you mean. Once you have introduced it, the listener can identify the bird. Use an before a vowel sound, even when the spelling starts with a consonant: an hour. Use a before a consonant sound: a university.")
addLesson("en","A2","Countable and uncountable nouns",
  "Use many and a few with plural countable nouns. Use much and a little with uncountable nouns. Some and a lot of work with both.",
  "We have a few apples and a little rice.","",
  "Try placing a number directly before the noun. Two apples works. For rice you normally count a unit such as two bowls of rice. Some words change meaning with the pattern. Coffee describes the drink in general, while two coffees can mean two servings.")
addLesson("en","B1","Present perfect continuous",
  "Use have or has + been + an -ing form for an activity continuing up to now or explaining a present result. Use since for a starting point and for for a duration.",
  "I’ve been waiting since nine.","",
  "Imagine that it is ten and you are still waiting. You can measure the same wait from its start, since nine, or by its length, for an hour. Compare I’ve painted the room, which emphasizes completion, with I’ve been painting the room, which emphasizes the activity.")
addLesson("en","B2","Deductions about the past",
  "Use must have for a strong positive inference, might have for a possibility and can’t have for a strong negative inference. Follow have with a past participle.",
  "The floor is wet. It must have rained.","",
  "Start with the evidence you have now and suggest a past cause. If rain is one of several explanations, say It might have rained. If you have evidence against rain, say It can’t have rained. In this pattern must expresses a conclusion, even though it can express obligation elsewhere.")
addLesson("en","C1","Reduced participle clauses",
  "Use an opening participle clause when its understood subject matches the main subject. Having plus a past participle makes an earlier action explicit.",
  "Having checked the figures, Maya signed the report.","",
  "Expand the opening to After Maya had checked the figures. Maya is also the person signing, so her name can be omitted from the first clause. Avoid Having checked the figures, the report was signed. That wording makes the report appear to have checked its own figures.")
addLesson("en","C2","The mandative subjunctive",
  "After a demand or recommendation, formal English can use the plain verb in a that-clause, including be for every subject. The negative is not plus the plain verb.",
  "The panel recommended that the decision be reviewed.","",
  "Compare The chair insisted that he was present with The chair insisted that he be present. The first can defend a claim about a fact. The second requires attendance. In the requirement reading, keep the plain form even after a past-tense reporting verb. A common alternative is should be present.")
addLesson("hu","A1","When to omit van",
  "In present-tense third-person descriptions with a noun or adjective, omit van or vannak. Keep the verb when stating location or existence.",
  "Anna tanár. Anna otthon van.","Anna is a teacher. Anna is at home.",
  "For a description in the first person say Tanár vagyok (I am a teacher). Change the subject to Anna and the present-tense linking verb disappears: Anna tanár. A location works differently. Use Anna itt van for Anna is here. In the past, the description also needs a verb: Anna tanár volt.")
addLesson("hu","A2","Yes-or-no questions",
  "A direct yes-or-no question can keep statement word order and use question intonation. In an indirect question, attach -e to the finite verb.",
  "Jössz? Nem tudom, jössz-e.","Are you coming? I don’t know whether you’re coming.",
  "Start with the statement Jössz (you are coming). Ask it aloud with a questioning melody. Now put the question inside a larger statement: Nem tudom, hogy jössz-e. The hyphenated particle marks the yes-or-no choice. With a question word, use that word instead: Nem tudom, mikor jössz.")
addLesson("hu","B1","Past tense",
  "Past forms contain a -t or -tt marker followed by personal endings. The choice of definite or indefinite conjugation still matters.",
  "Olvastam egy könyvet. Anna olvasta a levelet.","I read a book. Anna read the letter.",
  "Look first at the third-person singular form. Olvas becomes olvasott, while vár becomes várt. Other persons can use a shorter stem, as in olvastam. Learn a small set together: olvastam, olvastál, olvasott. For a known object, compare Anna olvasott with Anna olvasta a könyvet.")
addLesson("hu","B2","Reported requests",
  "After asking someone to do something, introduce the requested action with hogy and an imperative form. The ending reflects who is asked to act.",
  "Azt kérte, hogy várjak.","She asked me to wait.",
  "Start with the direct request Várj! (wait!). In the report I am the person waiting, so the verb becomes first-person várjak. If several of us are asked, say Azt kérte, hogy várjunk. The main verb reports the request and the second verb describes the desired action.")
addLesson("hu","C1","Paired relative clauses",
  "A demonstrative in the main clause can pair with a relative word in the next. Choose the ending of each independently according to its job in its own clause.",
  "Annak segítek, akit ismerek.","I help the person I know.",
  "Segít takes a dative recipient, so use annak for the person receiving help. Ismer takes an object, so the same person becomes akit in the second clause. Reversing the verbs changes the endings: Azt ismerem, akinek segítek (I know the person I help).")
addLesson("hu","C2","Degrees of comparison with minél",
  "Pair minél with annál to express two changing quantities. Both clauses typically include a comparative form and can have different subjects.",
  "Minél többet olvasok, annál többet értek.","The more I read, the more I understand.",
  "Start with two increases: többet olvasok and többet értek. Minél introduces the change used as a scale, and annál links the second change to it. The two can also move in opposite directions: Minél tovább várok, annál kevesebb időm marad (the longer I wait, the less time I have left).")
