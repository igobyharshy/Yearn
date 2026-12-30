-- Would you rather, who is in the wrong, what would you do, and more conversations. Original writing for Yearn.
-- Ids are permanent, because couples' threads point at them.

-- A shelf groups packs that belong together, whichever kind they are. Without one, a pack is listed by its kind.
alter table public.packs add column shelf text check (shelf in ('rather', 'wrong', 'what_do'));

insert into public.topics (slug, label, description, sensitive, position) values
  ('politics', 'Politics and society', 'Laws, fairness and the world outside.', true, 14);

insert into public.packs (id, kind, title, description, topic, position, shelf) values
  ('pack-wyr-terrible', 'game', 'Both are terrible', 'Two bad options. You still have to pick.', 'fun', 22, 'rather'),
  ('pack-wyr-tempting', 'game', 'Both are tempting', 'Two good options, and you lose one of them.', 'dreams', 23, 'rather'),
  ('pack-wyr-forgive', 'game', 'Which is worse to forgive', 'Pick the one you could live with.', 'talking', 24, 'rather'),
  ('pack-wyr-family', 'game', 'Family or us', 'Loyalty has to go somewhere.', 'family', 25, 'rather'),
  ('pack-wyr-roles', 'game', 'Who does what', 'Men, women, work and what is fair.', 'home', 26, 'rather'),
  ('pack-wyr-politics', 'game', 'Politics at the table', 'Argue with the idea, not with each other.', 'politics', 27, 'rather'),
  ('pack-wyr-society', 'game', 'What kind of world', 'There are decent people on both sides of every one.', 'politics', 28, 'rather'),
  ('pack-wyr-right', 'game', 'No clean hands', 'You would have to live with either.', 'talking', 29, 'rather'),
  ('pack-wyr-modern', 'game', 'Modern love', 'Trust, screens and desire.', 'intimacy', 30, 'rather'),
  ('pack-wyr-us', 'game', 'The two of us, but weird', 'Strange things that could only happen to a couple.', 'fun', 31, 'rather'),
  ('pack-wyr-food', 'game', 'Kitchen dilemmas', 'Strong feelings about lunch.', 'fun', 32, 'rather'),
  ('pack-wyr-powers', 'game', 'Powers and wishes', 'One gift each. Choose carefully.', 'dreams', 33, 'rather'),
  ('pack-wyr-everyday', 'game', 'Small daily choices', 'The questions that decide what living together is like.', 'everyday', 34, 'rather'),
  ('pack-wyr-time', 'game', 'Time and other lives', 'Past, future and the roads not taken.', 'dreams', 35, 'rather'),
  ('pack-wyr-money', 'game', 'If money came up', 'What you would trade, and what you would not.', 'money', 36, 'rather'),
  ('pack-wyr-heart', 'game', 'Harder than they look', 'No right answers, and some worth talking about.', 'talking', 37, 'rather'),
  ('pack-wyr-flirty', 'game', 'After dark', 'A little warmer.', 'intimacy', 38, 'rather'),
  ('pack-wrong-split', 'quiz', 'The ones that split the room', 'Both of them have a point. That is the trouble.', 'friction', 39, 'wrong'),
  ('pack-wrong-roles', 'quiz', 'His job, her job', 'Work, money, children and who gave up what.', 'home', 40, 'wrong'),
  ('pack-wrong-beliefs', 'quiz', 'Politics and beliefs', 'What happens when the news comes home.', 'politics', 41, 'wrong'),
  ('pack-wrong-loyalty', 'quiz', 'Whose side are you on', 'Friends, siblings and the people we love most.', 'family', 42, 'wrong'),
  ('pack-wrong-children', 'quiz', 'Parents and children', 'For people who have them, want them or would rather not.', 'parenting', 43, 'wrong'),
  ('pack-wrong-home', 'quiz', 'Trouble at home', 'Small domestic crimes. You are the jury.', 'home', 44, 'wrong'),
  ('pack-wrong-money', 'quiz', 'Whose money is it', 'Bills, gifts and one very expensive bicycle.', 'money', 45, 'wrong'),
  ('pack-wrong-family', 'quiz', 'Families, bless them', 'Everyone means well. That is the problem.', 'family', 46, 'wrong'),
  ('pack-wrong-phones', 'quiz', 'Phones, exes and friends', 'Modern problems with very old feelings underneath.', 'talking', 47, 'wrong'),
  ('pack-wrong-celebrations', 'quiz', 'Birthdays, holidays and other disasters', 'The higher the hopes, the better the story.', 'fun', 48, 'wrong'),
  ('pack-do-early', 'quiz', 'Awkward moments', 'You have ten seconds to react.', 'fun', 49, 'what_do'),
  ('pack-do-pressure', 'quiz', 'When life gets in the way', 'Bigger decisions, with no perfect option.', 'dreams', 50, 'what_do'),
  ('pack-do-trust', 'quiz', 'Trust and honesty', 'For an evening when there is time to talk.', 'talking', 51, 'what_do'),
  ('pack-do-imaginary', 'quiz', 'Extremely unlikely', 'Good practice, just in case.', 'fun', 52, 'what_do'),
  ('pack-ask-icebreak', 'conversation', 'Fun: warm up', 'Quick ones, for a car or a queue.', 'fun', 53, null),
  ('pack-ask-curious', 'conversation', 'Curious: things I may not know', 'You may be surprised, even after years.', 'growth', 54, null),
  ('pack-ask-close', 'conversation', 'Close: us, right now', 'About how things are between you today.', 'affection', 55, null),
  ('pack-ask-brave', 'conversation', 'Brave: the harder ones', 'Go slowly. Passing is always fine.', 'friction', 56, null),
  ('pack-ask-future', 'conversation', 'Serious: the life ahead', 'The conversations people wish they had sooner.', 'dreams', 57, null),
  ('pack-ask-big', 'conversation', 'Big: life, luck and right and wrong', 'Larger than the two of you.', 'growth', 58, null);

-- One question a line, under its pack and depth. The parts are: the question, its answers, then what to talk about after.
with lines as (
  select n, line, count(*) filter (where line like '# %') over (order by n) as g
  from string_to_table($q$
# pack-wyr-terrible deep
have your search history read out at our wedding | have your bank statements read out
find out I married you for money | find out I married you out of pity
have me forget our whole past | have me remember it all wrongly
be bored with me for forty years | be heartbroken over me for five
be the one who cheated | be the one who was cheated on
lose your best friend to keep me | lose me to keep your best friend
have everyone think you are cruel when you are kind | have everyone think you are kind when you are cruel
know I settled for you | know you settled for me
have your parents hate me | have my parents hate you
have me read every message you ever sent about me | read every one I ever sent about you
be left suddenly with no reason | be left slowly with every reason
work a job you hate until sixty | depend on my income until sixty
# pack-wyr-tempting deep
have the career of your dreams | have the family life of your dreams
have total freedom | have total security
be deeply respected | be deeply loved
have ten more years of life | have your twenties again
have a love that is exciting | have a love that is peaceful
raise your children near family | raise them where the opportunities are
be the most talented person you know | be the happiest person you know
be proud of your work | be proud of your home life
have one friend who would do anything for you | have thirty who are always fun
know you changed the world, uncredited | be celebrated for something small
have more time | have more money
be with someone who challenges you | be with someone who accepts you as you are
# pack-wyr-forgive deep
forgive a one-night mistake | forgive a year of secret, loving messages
have me lie to protect you | have me tell the truth and hurt you
have me hide a debt | have me hide a friendship
have me confess a kiss from years ago | never find out
have me still love an ex but never act on it | have me sleep with one and feel nothing
have me tell your secret to one friend | have me tell your secret to my mum
hear that I nearly left you once | hear it from someone else
have me miss your biggest day for work | have me come and resent it
have me read your diary | have me admit I wanted to
have me take my family's side in public | have me stay silent and say so later
be apologised to without change | be given change without an apology
have me vote for something you hate | have me not bother to vote
# pack-wyr-family deep
live with your parents for ten years | live with mine for ten years
move your ageing parent in with us | pay for a very good care home
marry without your family's blessing | wait years until they give it
pay for your sibling's wedding | pay for our own home sooner
have your parents choose our wedding | pay for it alone and keep it small
tell your parents they hurt me | ask me to let it go for peace
lend your brother our savings | watch him lose his home
have me earn less and be there for the children | have me earn more and miss a lot
raise children with strict rules | raise them with very few
give your children everything | make them earn everything
leave your money equally to your children | leave more to the one who needs it
cut off a cruel parent | care for them anyway in old age
# pack-wyr-roles deep
have one of us stay home with children | have both of us work and pay for childcare
have the higher earner decide on big purchases | have equal say whatever we earn
split every bill in half | each pay by what we earn
have one of us take the other's surname | both keep our own
be a full-time parent and lose your career | keep your career and miss the first steps
have men pay on first dates | always split the bill
have equal chores | have each do what they are best at
be judged for earning too little | be judged for being home too little
have a big wedding for our families | elope and upset them all
sign an agreement about money before marriage | marry on trust alone
have me relocate for your career | give yours up for mine
have children and no savings | have savings and no children
# pack-wyr-politics deep
pay high taxes and have free healthcare | pay low taxes and buy your own
have places reserved for groups held back for generations | have every place decided by marks alone
have a strong leader who gets things done | have a slow system that nobody can bully
have total free speech, hate included | have hateful speech banned by the state
have cameras everywhere and little crime | have full privacy and more crime
have everyone vote by law | have people vote only if they care
tax large inheritances heavily | let families pass on all they built
have one set of family laws for everyone | let each community keep its own
have open borders | have strict borders
build a dam that powers a city | save the villages it would flood
have voters decide big moral questions | have courts decide them
marry someone with your politics and not your humour | marry someone with your humour and not your politics
# pack-wyr-society deep
free ten guilty people | jail one innocent person
bring back the death penalty for the worst crimes | never let the state kill anyone
jail people to punish them | jail people only to reform them
give everyone a basic income | give more, but only to people who work
ban social media until sixteen | leave it to parents
let people end their life when gravely ill | forbid it to protect the vulnerable
break an unfair law | obey it while you fight it
separate great art from a terrible artist | stop supporting the art
give up flying for the climate | expect companies to change first
keep a tradition that hurts a few | drop one that comforts many
let schools teach values | leave values to the family
cancel someone for an old remark | let the past stay in the past
# pack-wyr-right deep
save me | save five strangers
report your own sibling for a serious crime | keep quiet and carry it
steal medicine to save me | obey the law and lose me
tell a dying person a painful truth | let them go with a comforting lie
know the day you will die | know the day I will
save our pet | save a stranger's life savings
do good for selfish reasons | do harm with good intentions
get justice | get peace
take a bribe that pays for your parent's surgery | refuse it and lose the time
be right and alone | be wrong and included
have your child be kind and unsuccessful | have your child be successful and cold
raise a child in a faith you doubt | raise them in none and upset your family
# pack-wyr-modern deep
share all our passwords | never ask to see each other's phone
have me follow my exes openly | have me hide that I do
have great chemistry and constant fights | have a calm life and little spark
have me find someone else attractive and say so | have me say nothing
schedule intimacy | wait for the mood and risk waiting long
know how many people I was with before you | never be told
have me stay close friends with an ex | have me hate an ex with real feeling
have me on my phone at dinner | have me ask you to put yours away every night
have me post about us constantly | have me never mention you online
always share our location | never be able to
have me flirt harmlessly with others | have me be jealous of everyone
be with someone who had a wild past | be with someone who wonders what they missed
# pack-wyr-us light
swap bodies with me for a day | swap phones with me for a week
be handcuffed to me for a weekend | not speak to me for a weekend
hear my thoughts for an hour | have me hear yours for an hour
let me pick your outfits for a month | let me pick your meals for a month
have me as your boss | be my boss
relive our first date exactly | redo it knowing what we know now
have our arguments subtitled | have our arguments scored by judges
be stuck in a lift with me | be stuck in an airport with me
let my mum plan our holiday | let your boss plan our holiday
have matching tattoos | have matching outfits every Sunday
star in a cooking show with me | star in a survival show with me
only text me in emoji | only text me in formal letters
# pack-wyr-food light
give up cheese | give up chocolate
eat only breakfast foods | never eat breakfast foods again
have a private chef but never choose the menu | choose every meal but cook it yourself
share every dessert | never share a dessert
cook every night and never clean | clean every night and never cook
eat the same dinner for a year | never repeat a dinner for a year
lose the ability to taste salt | lose the ability to taste sweet
never eat out again | never eat at home again
eat at a famous restaurant once | eat at our favourite place monthly for free
always have cold chips | always have warm fizzy drinks
let me order for you forever | order for me forever
eat alone every night | eat with both our families every night
# pack-wyr-powers light
fly, but only at walking speed | teleport, but only to places you dislike
pause time for an hour a day | rewind ten minutes once a day
read minds | be impossible to lie to
speak every language | play every instrument
never need sleep | never need to eat
talk to animals | talk to babies
be invisible | be unforgettable
know how every film ends | never remember a film you have seen
know exactly what people think of you | never be able to find out
have a photographic memory | be able to forget on purpose
be twice as clever | be twice as kind
be brilliant at one thing | be good at everything
# pack-wyr-everyday light
always be ten minutes late | always be an hour early
have a spotless home | have a full fridge
wake up at five every day | go to bed at three every night
never do laundry again | never wash up again
have no phone for a month | have no music for a month
live with a very loud neighbour | live with a very nosy neighbour
have one long holiday a year | have twelve long weekends a year
only ever share mornings | only ever share evenings
be too hot in bed | be too cold in bed
do all the housework | do all the paperwork and planning
have no privacy at home | have no company at home
plan the weekend on Monday | plan it on Saturday morning
# pack-wyr-time light
visit our past | visit our future
meet me five years earlier | meet me five years later
see your life at eighty | see your childhood once more
live a hundred years ago | live a hundred years from now
have a letter from your future self | send one to your past self
live in a big city together | live by an empty beach together
move abroad with me tomorrow | never move house again
be twenty with no money | be sixty with plenty
be famous now | be remembered after you are gone
know the date of your best day | be surprised by it
travel for a year with no money | stay home for a year with plenty
know how our story ends | never know, and always wonder
# pack-wyr-money deep
earn more and see me less | earn less and see me more
win a million alone | win half a million together
love your job and be broke | dislike your job and be rich
share every account | keep everything separate
own a small home | rent a beautiful one
be debt free | have a year off work
spend on trips | spend on our home
know each other's every purchase | never discuss purchases
lend money to a friend | say no to a friend
retire early and live simply | retire late and live well
inherit a house you cannot sell | inherit cash you must spend in a year
be the one who earns more | be the one who earns less
# pack-wyr-heart deep
hear a painful truth | be told a kind lie
argue and settle it tonight | sleep on it and talk tomorrow
be understood | be agreed with
be loved loudly | be loved quietly
have me fix the problem | have me sit in it with you
know every worry I have | trust me to tell you what matters
forgive too easily | forgive too slowly
be needed | be wanted
have a partner who is always honest | have one who is always gentle
lose all our photos | lose all our messages
give up your dream city for me | ask me to give up mine
be my first call with good news | be my first call with bad news
# pack-wyr-flirty light
have one long slow kiss | have a hundred quick ones
be surprised | be asked what you want
make the first move | have me make it
stay in bed all morning | go to bed very early
flirt over messages all day | save it all for the evening
get a massage | give one
dress up for me | have me dress up for you
keep the lights on | keep the lights off
have a planned night | have a spontaneous one
be told what I like about you | be shown
have a weekend in a hotel | have an empty home for a weekend
share a fantasy | hear one of mine
# pack-wrong-split deep
Imran bought a rare guitar for almost nothing from a seller who had no idea what it was worth. The seller's daughter Beth asks for it back at the same price. Imran says a sale is a sale. | Imran | Beth | Do you have to tell someone they are making a bad deal?
Carla lost her baby last year. Her best friend Joy hid her own pregnancy until month six to spare her. Carla found out from a photo and feels humiliated. Joy says there was no right way. | Carla | Joy | Would you want to be protected or told?
Nate stopped his wife Orla's card after she spent their holiday savings for the third time. Orla says she made a mistake, and he took away her freedom. | Nate | Orla | When does protecting our money become control?
Peter guessed his son Alec is gay and told him, warmly, that he is loved. Alec says that was his news to give, and it has been taken from him. | Peter | Alec | Is it ever right to say something for someone else?
Lin inherited a house. Her husband Mark wants to sell it to clear his student debt, which they pay together every month. Lin says it is her grandmother's home. | Lin | Mark | Is what you inherit yours or ours?
Dora donated a kidney to her brother without asking her husband Vik, who had begged her to wait. The brother is alive. Vik says she gambled with their children's mother. | Dora | Vik | How much say do we get over each other's bodies?
Toby promised his dying mother he would never sell her shop. It is now sinking the family. His wife Emi wants him to break the promise. | Toby | Emi | Do promises to the dead still count?
Selin invited her sister to the wedding but not the sister's husband Craig, who once drunkenly insulted her. He has been sober for four years. | Selin | Craig | How long should someone pay for who they used to be?
# pack-wrong-roles deep
Asha earns three times what Rohit does and also does most of the cooking. Rohit says he offered, and she redoes everything he cooks. Asha says it is quicker than explaining. | Asha | Rohit | Do I ever make it hard for you to help?
Liam stayed home for six years with the children. Now Kate wants a divorce and calls the savings "what I earned". Liam says she could only earn it because of him. | Liam | Kate | What is unpaid work worth?
Meera wants to go back to work when the baby is six months old. Her husband Arjun wants her to wait until two, and offers to pay her a salary. She is insulted. He thought it was respect. | Meera | Arjun | Would you find that offer kind or insulting?
Simon will not take paternity leave because he will lose a promotion that would pay for the house. Jess says he chose a title over his daughter. | Simon | Jess | What would you give up in the first year?
Gita refuses to take her husband's surname. Neil says it does not matter to him, but asks that the children have only his. Gita says then it does matter to him. | Gita | Neil | Whose name, and why?
Owen always pays on dates and likes it. Tara pays her half without asking, and he feels rejected. She says she does not want to owe anyone. | Owen | Tara | Is paying a kindness, a habit or a claim?
Bella's husband Cyrus lost his job. She suggested he do all the housework until he finds one. He says that when she was out of work, nobody asked her for that. | Bella | Cyrus | Would we expect the same from each other?
Hugh does not want his wife Paula to travel alone with a male colleague. He says he trusts her, and not him. Paula says that is not what trust means. | Hugh | Paula | Can you trust me and still feel uneasy?
# pack-wrong-beliefs deep
Jon found out that his wife Mara voted for the party he campaigns against. She says a ballot is secret, even from him. He says he feels lied to. | Jon | Mara | Do we have to tell each other how we vote?
Faye will not go to her father-in-law's birthday because of what he says about migrants. Her husband Lars asks her to come for two hours and ignore it. | Faye | Lars | When is keeping the peace the wrong thing to do?
Salma stopped believing years ago. Her husband Idris found out when she would not teach their son to pray. He says she let him marry someone else. | Salma | Idris | What changes in belief would you want to know about?
Greg took a well-paid job with an oil company. Nadia organises climate marches. The salary pays for the time she spends organising them. | Greg | Nadia | Is there any money you would refuse?
Leela's family wants a priest at the wedding. Tom is an atheist and says he will not make vows he does not mean. Leela says it is ten minutes of kindness. | Leela | Tom | Would you say words you do not believe, for me?
Zeke got a college place reserved for his community. His girlfriend Ana, with higher marks, missed hers. She said "it must be nice", and he has not forgotten it. | Zeke | Ana | What does a fair chance look like?
Vince posted a joke about religion. His wife Rima's family saw it, and she asked him to delete it. He says jokes are how he thinks. She says her mother cried. | Vince | Rima | Where does a joke stop being only a joke?
Ingrid gives a tenth of her income to charity. Her partner Paolo learned this while they were struggling with rent. She says she promised it before she met him. | Ingrid | Paolo | How much do we owe to people we have never met?
# pack-wrong-loyalty deep
Ewan knew that his friend was cheating and said nothing. The friend's wife is the best friend of Ewan's partner Nia. Nia found out that he knew for five months. | Ewan | Nia | Whose secrets do you owe me?
Sara's brother went to prison for fraud. She visits every month. Her husband Matt lost money in that fraud, and wants her to stop. | Sara | Matt | Could you love someone I could not forgive?
Leon gave his ex-wife a large sum for her surgery without telling his new wife Dina. He says she is the mother of his children. Dina says she would have said yes, if asked. | Leon | Dina | What do we owe the people who came before us?
Arlo's mother and his wife Kim do not speak. His mother is ill and wants to move in. Arlo has said yes. Kim says she will leave for as long as it lasts. | Arlo | Kim | How would we decide if it were us?
Priya promised to support Dan's restaurant for two years. It is year four. She wants to stop. He says it is about to work. | Priya | Dan | When is it right to stop believing in a dream?
Fred's sister asked him not to tell anyone that she had been drinking again. He told his wife Lulu. Lulu told the sister's husband, because of the children. | Fred | Lulu | Which secrets should always be broken?
June got the job that her partner Ali had told her about, and wanted. She says she was the better candidate. He says that is not the point. | June | Ali | Would you compete with me?
Hal wants to spend his last healthy years travelling. His wife Edie wants him to start a treatment that may give him longer, and will keep him in hospital. | Hal | Edie | Who should decide how we spend the time we have?
# pack-wrong-children deep
Rita told Joel before they married that she did not want children. Joel said that was fine and privately hoped she would change her mind. Seven years later he says he cannot stay without them. | Rita | Joel | Is there something you hope I will change my mind about?
Colin read his fourteen-year-old's messages and found out she was being bullied. His wife Tam says he helped her and also lost her trust for good. | Colin | Tam | How much privacy should a child have?
Bo wants to use their son's college fund for a treatment that may help their daughter walk without pain. Ruth says they promised the boy. | Bo | Ruth | Is fair the same as equal?
Mina smacked their child once, in a panic, after he ran into the road. Karl grew up being hit and says there is no "once". | Mina | Karl | What would you never do that your parents did?
Ines wants to adopt. Her husband Raf says he would only feel like a father to a child of his own, and that he is ashamed of it, but it is true. | Ines | Raf | Should some truths stay unsaid?
Stan pays for his son's flat. His daughter earns well and gets nothing. His wife Vi says he is punishing the one who worked hard. | Stan | Vi | Should help go to the one who needs it or the one who earned it?
Anouk wants their children to speak her language at home. Her husband Lee does not understand it, and feels like a guest at his own table. | Anouk | Lee | What must our children inherit from each of us?
Dev and Cass had a test in pregnancy that showed a serious condition. Dev wants to talk about every option. Cass says that by asking, he has already answered. | Dev | Cass | How would we want to talk about something this hard?
# pack-wrong-home light
Noor cooks every night and Theo washes up. Noor uses every pan in the kitchen. Theo has started choosing the recipes, and they are all one-pot. | Noor | Theo | What would a fair deal look like in our kitchen?
Jules cannot sleep with a fan on. Remy cannot sleep without one. Remy has quietly moved to the sofa and tells friends they have been "kicked out". | Jules | Remy | What is our version of the fan?
Cleo asked for help tidying before guests came. Ivo tidied one drawer, beautifully, for two hours. | Cleo | Ivo | Which of us is the drawer person?
Max threw away a mug with no handle. It was Sana's favourite, and Sana had never said so. | Max | Sana | What do I own that you would secretly like to throw away?
Bea works from home. Omar gets back at six and wants to talk straight away. Bea now hides in the bathroom for fifteen minutes. | Bea | Omar | How long do you need between work and people?
Kit turned the spare room into a gaming room while Lena was away for the weekend. Lena had been calling it "the study" for a year. | Kit | Lena | What does each of us need a space for?
Ravi keeps a list of every chore he does, with times. Dana found it and added "making lists" to the bottom. | Ravi | Dana | Which job do you do that I may not have noticed?
Ada's friend has been staying "for a few days". It is now day nineteen. Luca has started labelling the food. | Ada | Luca | How long is too long for a guest?
# pack-wrong-money deep
Tess earns twice what Eli does. They split rent in half because that was the deal when they earned the same. Eli has asked to change it. Tess says a deal is a deal. | Tess | Eli | What does fair mean to you: equal, or equal effort?
Hugo bought a bicycle that cost more than a month's rent, from his own savings. Mina found out when it was delivered. | Hugo | Mina | Above what amount should we tell each other first?
Farah lent her brother money from the joint account and planned to put it back before Joel noticed. Joel noticed. | Farah | Joel | What would you want me to do if my family asked for money?
Nico always says "I'll get this one" and later mentions how often he pays. Wren never asked him to pay. | Nico | Wren | Is there anything you have paid for that still bothers you?
Pia has debt she did not mention until they started looking at flats together. Sol is more upset about the silence than the sum. | Pia | Sol | What makes money hard to talk about for you?
Amir booked a surprise holiday for them both, then asked Jo for half. | Amir | Jo | When does a gift stop being a gift?
Lou quit a job without another lined up. Lou had been saying for months that it was unbearable. Kai says that is not the same as saying "I am quitting on Friday". | Lou | Kai | If you needed to leave a job, how would you want us to decide?
Vera won a small prize on a ticket Sam bought her as a present. Sam jokes about his half. He is not really joking. | Vera | Sam | What would we do with a small win?
# pack-wrong-family deep
Ines's mother has a key and lets herself in with soup. Paul loves the soup. Paul would like the key back. | Ines | Paul | Who should be able to walk into our home without asking?
Dev told his parents about the pregnancy before Rae was ready. He says he was too happy to hold it in. | Dev | Rae | Which news of ours should wait until we both say so?
Every year they spend the holidays with Yuki's family, because it is easier. Ben has stopped pretending to look forward to it. | Yuki | Ben | How should we divide the days that matter to both families?
Marta's sister was rude to Finn at dinner. Marta said nothing at the table and apologised in the car. Finn wanted it said at the table. | Marta | Finn | When should I step in for you, and when should I leave it?
Oscar tells his mum about every argument they have. Lily now gets advice from her at birthdays. | Oscar | Lily | Who is it all right to talk to about us?
Zara wants a wedding with twenty people. Milo's parents are paying and have a list of a hundred and forty. Milo says it is only one day. | Zara | Milo | When someone helps us, how much say should they get?
Gus's father needs care and Gus offered him their spare room, then told Anya. | Gus | Anya | What would we do if one of our parents needed us?
Hana corrects Leo's stories in front of friends. The corrections are always right. | Hana | Leo | Do I ever do this to you?
# pack-wrong-phones deep
Cora saw a message light up on Ned's phone and read it. It was nothing. Ned is upset that she looked, and Cora is upset that he is upset. | Cora | Ned | What is private between us, and what would feel like a secret?
Alix is still good friends with an ex. Rob knew this from the start, and has now asked for fewer dinners. | Alix | Rob | What would help you feel at ease with someone from my past?
Tariq posted a photo of Elsie asleep because it was sweet. Elsie wants it down. It has two hundred likes. | Tariq | Elsie | What should we ask before posting?
Mo scrolls through dinner. Greta has started reading a novel at the table to make a point. | Mo | Greta | When do you most want my full attention?
Ida shares her location with her partner Cal. She forgot, and Cal asked why she was at a bar when she had said she was tired. | Ida | Cal | Should we share locations? What for?
Theo's best friend does not like Mei, and says so. Theo still sees him every week, and tells Mei what he said. | Theo | Mei | What would you want to know, and what would you rather not?
Sunny liked an old holiday photo of a former crush at one in the morning. Pat would like to discuss it. Sunny would like it noted that thumbs slip. | Sunny | Pat | What counts as flirting online, to you?
Rosa watched the last episode without Will. She then acted surprised, badly. | Rosa | Will | Which of our rituals must never be done alone?
# pack-wrong-celebrations light
Quinn said "I don't want anything for my birthday". Abe got nothing. | Quinn | Abe | When do you say one thing and hope I hear another?
Nell planned a surprise party for Ash, who has said for years that surprise parties are a nightmare. Ash smiled all evening and has been quiet since. | Nell | Ash | What would your ideal birthday have in it?
Teo proposed at his cousin's wedding. The cousin had said yes. Juno had said yes too, and is mortified. | Teo | Juno | Which moments of ours should have an audience?
On holiday, Ola wants museums from nine. Bram wants a chair and a book. By Wednesday they are eating breakfast separately. | Ola | Bram | How much of a holiday should we spend apart?
Fern gave Dom a gym membership as a present. Dom gave Fern a vacuum cleaner. Both had asked for exactly that. Their friends are horrified. | Fern | Dom | What is the most practical gift you would truly love?
Isla forgot their anniversary. Gabe remembered, said nothing, and waited until midnight to mention it. | Isla | Gabe | If I forget something important, how would you like to tell me?
Rue got upgraded to first class and took it. Van spent nine hours in the middle seat behind. | Rue | Van | Would you take the seat? Be honest.
Kofi sold a present from Lise online, and Lise's friend bought it. | Kofi | Lise | What should you do with a gift you do not like?
# pack-do-early light
A waiter flirts with me while you are sitting right there. | Enjoy it, they have taste | Join in | Hold my hand | Mention it on the way home | What would you want me to do?
You open a present from me and you really do not like it. | Tell you straight away | Wear it once | Say thank you, tell you later | Take it to the grave | Has this happened?
I have told the same story three times tonight. | Listen again | Finish it for me | Give me a look | Leave the table | Which story of mine is it?
You arrive at a party and your ex is there. | Say hello together | Say hello alone | Nod from afar | Suggest another party | What would help me in that moment?
Your friends tease me and I laugh, but not with my eyes. | Change the subject | Say something then | Ask me later | Trust I am fine | How can you tell when I am not fine?
You break something I love, and I am out. | Call me at once | Fix it first | Tell me when I am back | Find an identical one | What would you hope I did?
I come home with a haircut that is a mistake. | Say it is great | Ask if I like it | Laugh, kindly | Offer me a hat | How honest should we be about looks?
Someone at dinner asks when we are getting married, or having children. | Joke | Answer honestly | Change the subject | Look at me | What should our standard answer be?
# pack-do-pressure deep
I am offered a dream job in a country you have never wanted to live in. | Go together | Try long distance first | Ask me to stay | Need a visit before deciding | What could you not leave behind?
I lose my job and do not want to talk about it. | Give me space | Make a plan with me | Ask daily, gently | Take over the bills quietly | What would you need from me if it were you?
You realise you are doing much more at home than I am. | Say so today | Wait for a calm moment | Stop, and see if I notice | Suggest a new split | Is this true at the moment?
One of us wants a child sooner than the other. | Set a date to talk again | Talk to someone neutral | Wait and see | Name what frightens us | What would help you say how you really feel?
Your closest friend tells you they do not trust me. | Tell me | Ask them why | Defend me | Watch for a while | Whose opinion of us matters most to you?
I want to go back to studying, and money would be tight for two years. | Say yes | Do the sums first | Ask for a trial | Take turns: you next | What have you put off for practical reasons?
You are more tired and flat than usual, for weeks. | Tell me early | Hide it | Tell a friend first | See a doctor | What would make it easier to tell me?
We both want the same evening off, and only one of us can have it. | Toss a coin | Whoever is more tired | Whoever asked first | Find help so both can | Who usually gives in?
# pack-do-trust deep
You find out I told someone something you had asked me to keep private. | Ask why | Say how it felt | Go quiet | Trust me less for a while | What of yours should I never repeat?
You have a small crush on someone at work. It means nothing. | Tell me | Keep a little distance | Keep it to yourself | Laugh about it with me | Would you want me to tell you?
I promise to change something, and three months later I have not. | Remind me | Ask what is in the way | Let it go | Say it is serious | Is there a promise I should pick up again?
You find an old love letter to me from somebody else, in a box. | Read it | Put it back | Ask about it | Tease me | Should we keep things from past relationships?
You said something in an argument that you did not mean. | Apologise straight away | Write it down | Wait until I am calm | Show it by what I do | What makes an apology work for you?
A friend's partner is cheating, and you know. | Tell the friend | Talk to the partner | Stay out of it | Ask me what to do | Would you want to be told?
I say I am fine and I am clearly not. | Ask again | Bring tea | Wait | Say what you have noticed | What should I say in place of "fine"?
You disagree with a big decision I have already made. | Say so once | Support me anyway | Ask me to rethink | Ask why I did not include you | Which decisions should always be shared?
# pack-do-imaginary light
A film crew wants to follow us for a month. | Yes, immediately | Only for a lot of money | Only my good side | Absolutely not | What would the most boring episode show?
We find a bag of cash in a rented car. | Hand it in | Count it first | Buy one nice dinner, hand it in | Never speak of it again | Who would crack first?
A clone of me turns up, slightly nicer. | Keep us both | Ask it to do the chores | Test us with questions | Choose the original | Which question would only I get right?
We wake up and it is ten years ago. | Find you at once | Buy the right shares | Fix one mistake | Go back to sleep | What would you say to me first?
We are locked in a museum overnight. | Explore everything | Find the café | Build a bed | Set off the alarm | What would we steal, purely in theory?
Zombies. We have one bag and five minutes. | Food | Tools | The pet | You pack, I panic | What is our plan, really?
A genie gives us one wish, and we must agree on it. | Health | Money | Time | More wishes, obviously | How long would it take us to agree?
We swap lives with our neighbours for a week. | Yes, I like their kitchen | Only for a day | Only if they tidy ours | No, I have seen things | Whose life would you try instead?
# pack-ask-icebreak light
What is the most confident you have ever been while being completely wrong?
Which of us would be banned from a shop first, and for what?
What would you put in a vending machine that only we could use?
What is a rule from your childhood home that made no sense? | Did you ever find out why?
If I were a weather forecast today, what would I be?
What is something small that you are a terrible snob about?
Which two of our friends would survive swapping lives?
What did you believe for far too long as a child? | Who told you the truth?
What would be the title of the group chat about us?
What is the best bad idea we have ever had?
# pack-ask-curious light
What was your life like the month before we met? | What were you hoping for?
Which teacher, neighbour or relative shaped you more than they know?
What do strangers usually get wrong about you?
What were you known for at school? | How much of that is still true?
Which job would you try for one year if nothing depended on it?
What do you do differently when nobody is watching?
What have you changed your mind about since we got together?
Which compliment have you kept for years?
What are you better at than you let people think?
What would you like to be asked about more?
# pack-ask-close deep
When did you last feel proud to be with me?
What do we do well that other couples might envy?
What have we stopped doing that you miss? | Could we bring it back this week?
What is something I do for you that I probably think you have not noticed?
When do you find it easiest to love me? | And hardest?
What do you want to be thanked for?
What makes you feel lonely, even when I am there?
Which part of our week would you protect at any cost?
What could I do less of? | What would you like in its place?
What is one thing you hope never changes about us?
# pack-ask-brave deep
What are you afraid to tell me because of how I might react? | How could I make it safer?
What is something we have never really resolved?
Which of my reactions do you brace yourself for?
Where do you feel you give in too often?
What did an earlier relationship teach you that you still carry?
What would you want to say if you knew I would only listen?
When have I hurt you without knowing it? | What would help now?
What do you need to hear from me after we argue?
What are we both pretending is fine?
If we asked someone for help with one thing, what should it be?
# pack-ask-future deep
What does a good life look like, if nobody else could see it?
What do you want us to have decided by this time next year?
What are your honest feelings about children, today? | What might change them?
Where should we grow old? | Who should live nearby?
What would you want me to know if you became seriously ill?
How would we stay close if one of us had to work far away?
Which family pattern should stop with us?
What would you regret not trying together?
How do you want us to make decisions when we cannot agree?
What should people say about us when we are eighty?
# pack-ask-big deep
Do you think people really change? | What changed you?
Is it ever right to break a promise?
What do we owe our parents, and what do we not?
Do you believe in luck, fate or neither?
Can you love someone and not like them for a while?
What is worth being unpopular for?
Is there anything you think can never be forgiven?
What does being a good person ask of you on an ordinary day?
Would you want to know the future if you could not change it?
What do you hope is true, although you cannot prove it?
$q$, E'\n') with ordinality t(line, n)
  where line <> ''
), questions as (
  select k.id as pack, k.topic, k.shelf, split_part(h.line, ' ', 3) as depth, string_to_array(l.line, ' | ') as f,
    row_number() over (partition by l.g order by l.n)::int as place
  from lines l join lines h on h.g = l.g and h.line like '# %' join public.packs k on k.id = split_part(h.line, ' ', 2)
  where l.line not like '# %'
)
insert into public.prompts (id, kind, topic, depth, body, options, follow_up, daily, pack_id, pack_position)
select substr(pack, 6) || '-' || lpad(place::text, 2, '0'),
  case when shelf is null then 'open' when shelf = 'what_do' then 'choice' else 'this_or_that' end,
  topic, depth,
  case shelf when 'rather' then 'Would you rather ' || f[1] || ' or ' || f[2] || '?' when 'wrong' then f[1] || ' Who is in the wrong?'
    when 'what_do' then f[1] || ' What do you do?' else f[1] end,
  coalesce((
    select jsonb_agg(jsonb_build_object('id', chr(96 + i::int), 'label', upper(left(label, 1)) || substr(label, 2)) order by i)
    from unnest(case shelf when 'rather' then f[1:2] when 'wrong' then f[2:3] when 'what_do' then f[2:5] end) with ordinality a(label, i)), '[]'),
  case when shelf is null then f[2] when shelf = 'wrong' then f[4] when shelf = 'what_do' then f[6] end,
  false, pack, place
from questions;
