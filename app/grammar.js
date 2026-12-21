// Each lesson has a title, rule, example and optional English translation.
// Levels are suggested reading order, subject to language-specific review.
const levels=["A1","A2","B1","B2","C1","C2"]
const library={
  es:{
    A1:[
      ["Gender and number","Match the article and adjective to the noun. An adjective ending in -o usually changes to -a with a feminine noun. Add -s after an unstressed vowel for the plural.","El libro rojo. Las casas rojas.","The red book. The red houses."],
      ["Present tense and subjects","For regular -ar verbs, replace -ar with -o, -as, -a, -amos, -áis or -an. The ending often tells you who acts, so you can leave out the subject pronoun.","Hablo español. ¿Hablas inglés?","I speak Spanish. Do you speak English?"],
      ["Ser and estar","Use ser to identify someone or describe a characteristic. Use estar for a person’s location or current state.","Ana es médica. Hoy está en casa.","Ana is a doctor. Today she is at home."]],
    A2:[
      ["Plans with ir a","Use a present form of ir + a + an infinitive to talk about a plan.","Voy a caminar.","I’m going to walk."],
      ["Direct object pronouns","Use lo, la, los or las for a definite object already mentioned. Place the pronoun before a simple conjugated verb.","¿Tienes las llaves? Sí, las tengo.","Do you have the keys? Yes, I have them."]],
    B1:[
      ["Preterite or imperfect?","The imperfect sets the scene or describes a habit. The preterite presents an event as a completed whole.","Antes andaba mucho. Ayer anduve dos kilómetros.","I used to walk a lot. Yesterday I walked two kilometres."],
      ["Wishes with que","When you want someone else to do something, use querer que with the subjunctive. For your own action, use the infinitive.","Quiero salir. Quiero que vengas.","I want to go out. I want you to come."]],
    B2:[
      ["Imagined conditions","Use si + imperfect subjunctive for an unlikely present condition. Use the conditional in the result clause.","Si tuviera tiempo, viajaría más.","If I had time, I would travel more."],
      ["Se and passive agreement","In a passive construction with se, the verb agrees with the thing affected, even when it follows the verb.","Se vende una casa. Se venden dos pisos.","One house is for sale. Two flats are for sale."]],
    C1:[
      ["Concession with aunque","Use the indicative to assert a fact. The subjunctive can leave it open or treat it as irrelevant to the outcome.","Aunque llueve, salgo. Aunque llueva, saldré.","Although it’s raining, I’m going out. Even if it rains, I’ll go out."],
      ["Past conditions with present results","Use the pluperfect subjunctive after si for an unreal past condition. A simple conditional can express its result now.","Si hubiera dormido más, ahora estaría mejor.","If I had slept more, I would feel better now."]],
    C2:[
      ["Topic and emphasis","An object moved to the front as the topic usually leaves a matching pronoun in the clause. Contrastive emphasis can instead fall on the final noun.","Ese libro ya lo leí. Leí el otro.","That book, I already read. I read the other one."],
      ["Future subjunctive in legal writing","A form such as incumpliere can mark a possible future event in formal provisions. In ordinary speech, use the present indicative after si for an open condition.","Si el comprador incumpliere el contrato…","If the buyer should breach the contract…"]]
  },
  de:{
    A1:[
      ["Verb in second position","In a main statement the conjugated verb normally follows the first unit. If a time expression comes first, the subject can follow the verb.","Am Montag gehe ich zur Schule.","On Monday I go to school."],
      ["The accusative article","The masculine definite article changes from der to den for a direct object. Die and das stay the same.","Der Hund sieht den Mann.","The dog sees the man."]],
    A2:[
      ["Perfect tense with sein","Many verbs of movement to a destination take sein in the perfect. Put the participle at the end of the main clause.","Ich bin nach Hause gegangen.","I went home."],
      ["Separable prefixes","In a simple main clause the stressed prefix of a separable verb moves to the end. In the infinitive it stays attached.","Ich stehe um sieben auf. Ich muss früh aufstehen.","I get up at seven. I have to get up early."]],
    B1:[
      ["Reasons with weil","In standard written German a clause introduced by weil places the conjugated verb at the end.","Ich bleibe hier, weil es regnet.","I’m staying here because it’s raining."],
      ["Relative pronouns","Choose gender and number from the noun being described. Choose case from the pronoun’s role inside the relative clause.","Das ist der Mann, dem ich helfe.","That’s the man I’m helping."]],
    B2:[
      ["Passive events and states","Werden + past participle presents a process. Sein + past participle can describe the resulting state.","Die Tür wird geöffnet. Die Tür ist geöffnet.","The door is being opened. The door is open."],
      ["Unreal conditions","Use Konjunktiv II for a hypothetical situation. Common forms include hätte and wäre. Würde with an infinitive is frequent for other verbs.","Wenn ich Zeit hätte, würde ich kommen.","If I had time, I’d come."]],
    C1:[
      ["Reported speech","Konjunktiv I lets a writer attribute a statement to a source without endorsing it. Compare indicative ist with reported sei.","Sie erklärte, der Zug sei pünktlich.","She stated that the train was on time."],
      ["Expanded participles","A participle before a noun can carry its own modifiers. Give the participle an adjective ending and read the whole group as a description.","die gestern veröffentlichte Studie","the study published yesterday"]],
    C2:[
      ["Modal verbs and reported claims","Sollen with a perfect infinitive can report what others claim about a past event. Wollen can attribute the claim to the subject.","Er soll dort gewesen sein. Er will dort gewesen sein.","He is said to have been there. He claims to have been there."],
      ["The substitute infinitive","With a modal governing another infinitive in the perfect, use two infinitives. In a subordinate clause the finite auxiliary typically precedes both.","Sie sagt, dass sie lange hat warten müssen.","She says she had to wait a long time."]]
  },
  en:{
    A1:[
      ["Present simple","Add -s or -es for he, she and it with most verbs. Keep the base form with I, you, we and they.","I walk to work. She walks to school."],
      ["Questions with be","Move am, is or are before the subject to make a yes-or-no question.","You are ready. Are you ready?"]],
    A2:[
      ["Questions with did","Use did before the subject and the base form after it, even for irregular verbs.","You ran yesterday. Did you run yesterday?"],
      ["Simple past or present perfect?","Use the simple past with a finished past time. Use have or has plus the participle for an experience up to now.","I went there in May. I have been there twice."]],
    B1:[
      ["Defining relative clauses","Use who for people and which for things. You can omit the relative pronoun when it is the object of a defining clause.","The book I borrowed is on the desk."],
      ["Open conditions","For a possible future event, use the present simple in the if clause and will plus a base verb for the predicted result.","If it rains, we’ll stay home."]],
    B2:[
      ["Past counterfactuals","Use if + past perfect and would have + participle to imagine a different past.","If we had left earlier, we would have caught the train."],
      ["Passive reporting","Use a passive reporting verb and a perfect infinitive when the reported event happened earlier.","The ship is believed to have sunk in 1912."]],
    C1:[
      ["Negative inversion","After a fronted negative adverbial, put the auxiliary before the subject. Add do if there is no other auxiliary.","Rarely do we see snow here."],
      ["Cleft sentences","Use It was … that to focus attention on one part of a statement, often to correct an assumption.","It was the timetable that changed."]],
    C2:[
      ["Formal conditional inversion","In formal prose, omit if and move had before the subject to express a counterfactual past condition.","Had the evidence emerged earlier, the verdict might have differed."],
      ["Ellipsis in comparisons","A repeated verb phrase can be omitted after an auxiliary if the reader can recover it. Retain the auxiliary to make the comparison clear.","She trusts Leo more than I do."]]
  },
  hu:{
    A1:[
      ["Vowel harmony","Choose the suffix variant that fits the vowels in the stem. For location inside something, ház takes -ban and erdő takes -ben.","a házban · az erdőben","in the house · in the forest"],
      ["Nouns after numbers","After a numeral the counted noun normally stays singular. Compare könyvek on its own with két könyv.","Két könyv van az asztalon.","There are two books on the table."]],
    A2:[
      ["Destination or location?","Use -ba or -be for motion into something and -ban or -ben for location inside it.","Bemegyek a házba. A házban vagyok.","I enter the house. I’m in the house."],
      ["The object ending","Direct objects usually take -t, sometimes with a linking vowel. A final short a or e often lengthens.","Egy almát kérek.","I’d like an apple."]],
    B1:[
      ["Definite conjugation","A definite third-person object usually requires the definite verb paradigm. Compare an unspecified book with a particular book.","Olvasok egy könyvet. Olvasom a könyvet.","I’m reading a book. I’m reading the book."],
      ["Verbal prefixes in negatives","In a neutral positive statement the prefix often attaches to the verb. With ordinary verb negation it usually follows the verb.","Megírom a levelet. Nem írom meg a levelet.","I’ll write the letter. I won’t write the letter."]],
    B2:[
      ["Hypothetical conditions","Use conditional verb forms in both clauses for an unreal present situation.","Ha lenne időm, többet olvasnék.","If I had time, I would read more."],
      ["Possession with van","Mark the possession on the noun. An explicit possessor can take -nak or -nek. Use nincs to deny possession in the singular.","Annának van egy kutyája.","Anna has a dog."]],
    C1:[
      ["Contrastive focus","Position the focused unit directly before the finite verb. A verbal prefix normally moves after the verb in this pattern.","Anna írta meg a levelet.","It was Anna who wrote the letter."],
      ["Personal infinitives","An infinitive after kell can carry a personal ending that identifies who must act.","El kell indulnunk.","We have to set off."]],
    C2:[
      ["Scope of negation","Moving nem before the focused phrase can deny the identity of the participant instead of denying the event.","Nem Anna írta meg a levelet.","It wasn’t Anna who wrote the letter."],
      ["Concessive repetition","A repeated verb form with a question word between the two occurrences can express an unrestricted concession.","Kerül, amibe kerül, megveszem.","Whatever it costs, I’m buying it."]]
  }
}
