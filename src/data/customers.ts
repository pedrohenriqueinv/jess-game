import { AnimalId, ItemId } from '../core/types';

export interface CustomerDialogues {
  entering: string[];
  waiting: string[];
  impatient: string[];
  served: string[];
  favoriteServed: string[];
  eating: string[];
  petGreet: string[];
  wrongDish: string[];
  leavingHappy: string[];
  leavingSad: string[];
}

export interface CustomerDef {
  id: AnimalId;
  name: string;
  species: string;
  favoriteDish: ItemId;
  personality: string;
  favoriteQuote?: string;
  funFact?: string;
  dialogues: CustomerDialogues;
  chapters: [
    { thresholdVisits: number; story: string; rewardLabel: string; bonusCoins: number; cosmeticUnlock?: string },
    { thresholdVisits: number; story: string; rewardLabel: string; bonusCoins: number; cosmeticUnlock?: string },
    { thresholdVisits: number; story: string; rewardLabel: string; bonusCoins: number; cosmeticUnlock?: string }
  ];
}

export const CUSTOMERS: CustomerDef[] = [
  {
    id: 'cat_orange',
    name: 'Mingau',
    species: 'Gato Laranja',
    favoriteDish: 'dish_burger',
    personality: 'Sempre com fome de hambúrguer, ronrona feliz ao sentir cheiro da chapa e adora dar gorjetas!',
    favoriteQuote: 'Miau! Se tiver hambúrguer quentinho, já ganhou meu coração!',
    funFact: 'Tira um cochilo ao sol na pracinha todo dia depois do almoço.',
    dialogues: {
      entering: ['Miau! Que cheiro bom!', 'Oi Chef, cheguei com fome!', 'Hora do rango! Miau~'],
      waiting: ['Já tô salivando...', 'Capricha na chapa, Chef!', 'Tô sentindo o aroma daqui!'],
      impatient: ['Miau... minha barriga ronca!', 'Tá demorando um pouquinho...', 'A fome apertou, miau!'],
      served: ['Miau! Que delícia!', 'Oba, bem quentinho!', 'Perfeito! Purr~'],
      favoriteServed: ['Meu hambúrguer favorito! ♥', 'Miau!! Melhor lanche da vila!', 'Ronronando de alegria!'],
      eating: ['Nham nham... miau~', 'Cada mordida tá incrível!', 'Purr~ quentinho!'],
      petGreet: ['Miau! Oi amiguinho fofo!', 'Clara, que laço lindo! ♥', 'Vem cá ganhar carinho!'],
      wrongDish: ['Ops, esse não é meu pedido!', 'Miau? Pedi outra coisa!'],
      leavingHappy: ['Até logo, Chef! Miau!', 'Volto amanhã com certeza!'],
      leavingSad: ['Fica pra próxima, miau...', 'Vou procurar outro lanche...']
    },
    chapters: [
      { thresholdVisits: 3, story: 'Mingau adorou seu lanche e prometeu voltar com apetite!', rewardLabel: '+14 moedas Gorjeta fiel', bonusCoins: 14 },
      { thresholdVisits: 7, story: 'Mingau trouxe sua amiga Cinza e presenteou uma tiara fofa!', rewardLabel: 'Desbloqueia Tiara de Gatinho + 24 moedas', bonusCoins: 24, cosmeticUnlock: 'hat:cat_ears' },
      { thresholdVisits: 12, story: 'Mingau declarou seu bistrô o melhor da cidade!', rewardLabel: 'Desbloqueia Avental de Gatinho + 40 moedas', bonusCoins: 40, cosmeticUnlock: 'outfit:cat_apron' }
    ]
  },
  {
    id: 'cat_grey',
    name: 'Cinza',
    species: 'Gata Cinza',
    favoriteDish: 'dish_salad',
    personality: 'Elegante, observadora e apaixonada por ingredientes frescos e detalhes caprichados da decoração.',
    favoriteQuote: 'Um ambiente bem decorado deixa qualquer salada ainda mais saborosa.',
    funFact: 'Escreve a coluna gastronômica do jornal semanal da Vila dos Bichos.',
    dialogues: {
      entering: ['Boa tarde, Chef!', 'Que ambiente encantador!', 'Pronta para minha refeição!'],
      waiting: ['Admiro a decoração daqui.', 'Ingredientes frescos fazem diferença!', 'Aguardando com elegância~'],
      impatient: ['Meu relógio está correndo...', 'Hmm, o serviço atrasou...', 'Preciso voltar à redação!'],
      served: ['Apresentação impecável! ♥', 'Delicioso, Chef!', 'Nota dez para o bistrô!'],
      favoriteServed: ['Salada fresquinha, meu xodó! ♥', 'Vou elogiar na minha coluna!', 'Simplesmente sublime!'],
      eating: ['Sabor equilibrado e leve.', 'Que textura maravilhosa!', 'Hmm... refinado!'],
      petGreet: ['Que mascote mais elegante!', 'Clara é pura fofura! ♥', 'Adoro bichinhos no salão!'],
      wrongDish: ['Creio que houve um engano!', 'Não foi isso que escolhi, Chef.'],
      leavingHappy: ['Excelente experiência!', 'Até a próxima crítica positiva!'],
      leavingSad: ['Infelizmente não pude esperar...', 'Que pena, fica para outro dia.']
    },
    chapters: [
      { thresholdVisits: 3, story: 'Cinza elogiou o frescor das suas saladas.', rewardLabel: '+12 moedas', bonusCoins: 12 },
      { thresholdVisits: 7, story: 'Ela escreveu uma resenha brilhante no jornal dos bichos!', rewardLabel: 'Desbloqueia Bolinhas Fofas + 24 moedas', bonusCoins: 24, cosmeticUnlock: 'pattern:dots' },
      { thresholdVisits: 12, story: 'Virou cliente VIP de todas as unidades!', rewardLabel: '+44 moedas', bonusCoins: 44 }
    ]
  },
  {
    id: 'mouse',
    name: 'Tobi',
    species: 'Ratinho',
    favoriteDish: 'dish_soup',
    personality: 'Pequeno no tamanho, gigante na alegria ao receber uma tigelinha fumegante feita na hora.',
    favoriteQuote: 'Cheirinho de sopa caseira é o melhor abraço do mundo!',
    funFact: 'Coleciona mini colheres de madeira e anota receitas num caderninho minúsculo.',
    dialogues: {
      entering: ['Pim-pim! Cheguei!', 'Oi Chef, mesa para um!', 'Que cozinha animada!'],
      waiting: ['Tô anotando tudo no caderninho!', 'Sente só esse aroma!', 'Mal posso esperar!'],
      impatient: ['Ui, minhas patinhas cansaram!', 'Tô ficando com fominha...', 'Chef, não esquece de mim!'],
      served: ['Uau, parece gigante! ♥', 'Quentinho e cheiroso!', 'Obrigado, Chef!!'],
      favoriteServed: ['Sopinha caseira!! Amei! ♥', 'O melhor abraço em tigela!', 'Vou guardar essa receita!'],
      eating: ['Slurp... hmmm!', 'Tão gostoso que até esquenta!', 'Delícia pura!'],
      petGreet: ['Oi amiguinho! Não me morde hehe!', 'Clara, você é tão fofinha! ♥', 'Que guizo bonitinho!'],
      wrongDish: ['Eita, acho que trocou o prato!', 'Esse não é o meu pedido!'],
      leavingHappy: ['Barriguinha cheia, coração feliz!', 'Até breve, Chef!'],
      leavingSad: ['Sniff... fiquei sem comer...', 'Volto numa hora mais calma...']
    },
    chapters: [
      { thresholdVisits: 3, story: 'Tobi levou o cheirinho de sopa na memória.', rewardLabel: '+12 moedas', bonusCoins: 12 },
      { thresholdVisits: 7, story: 'Trouxe queijo artesanal para agradecer!', rewardLabel: 'Desbloqueia Broche Estrela + 22 moedas', bonusCoins: 22, cosmeticUnlock: 'acc:blush_pin' },
      { thresholdVisits: 12, story: 'Tobi virou fã número 1 da cozinha!', rewardLabel: '+40 moedas', bonusCoins: 40 }
    ]
  },
  {
    id: 'bunny',
    name: 'Pipoca',
    species: 'Coelha',
    favoriteDish: 'dish_cake',
    personality: 'Saltitante e sonhadora, vive planejando festas cheias de bolos coloridos e saladas fresquinhas.',
    favoriteQuote: 'Um pedacinho de bolo de morango transforma qualquer tarde em festa!',
    funFact: 'Organiza piqueniques floridos aos domingos e sempre leva guardanapos bordados.',
    dialogues: {
      entering: ['Oii! Que dia lindo!', 'Cheguei saltitando!', 'Hora de algo docinho! ♥'],
      waiting: ['Tô planejando o próximo piquenique!', 'Tudo aqui é tão fofo!', 'Vai sair já, Chef?'],
      impatient: ['Minhas orelhinhas murcharam...', 'Ai ai, demora um pouquinho?', 'Preciso de açúcar logo!'],
      served: ['Que lindeza de prato! ♥', 'Amei! Parece de festa!', 'Obrigada, Chef querida!'],
      favoriteServed: ['Bolo de morango!! Festa! ♥', 'O melhor doce do mundo!', 'Tô saltitando por dentro!'],
      eating: ['Nhac nhac... doce perfeito!', 'Que delícia macia!', 'Quero todo dia!'],
      petGreet: ['Aiii que fofura!! ♥', 'Clara, seu laço combina comigo!', 'Posso fazer carinho?'],
      wrongDish: ['Opsie! Esse prato é de outra mesa!', 'Hihi, acho que não pedi esse!'],
      leavingHappy: ['Tchauzinho! Tudo mágico!', 'Obrigada pelo carinho!'],
      leavingSad: ['Aww, não deu tempo hoje...', 'Fica pra próxima festinha...']
    },
    chapters: [
      { thresholdVisits: 3, story: 'Pipoca deu pulinhos de alegria na mesa!', rewardLabel: '+14 moedas', bonusCoins: 14 },
      { thresholdVisits: 7, story: 'Ela pediu para você cuidar da festa da primavera!', rewardLabel: 'Desbloqueia Maria-Chiquinha + 26 moedas', bonusCoins: 26, cosmeticUnlock: 'hair:pigtails' },
      { thresholdVisits: 12, story: 'A festa da Pipoca foi um sucesso absoluto!', rewardLabel: '+48 moedas', bonusCoins: 48 }
    ]
  },
  {
    id: 'duck',
    name: 'Quack',
    species: 'Patinho',
    favoriteDish: 'dish_fries',
    personality: 'Chega animado batendo asas, conversa com todo o salão e não resiste a petiscos crocantes.',
    favoriteQuote: 'Quack! Quanto mais crocante a batatinha, mais alto eu bato as asas!',
    funFact: 'Conhece todos os atalhos do lago e quase sempre chega antes do horário de pico.',
    dialogues: {
      entering: ['Quack! Bom dia, pessoal!', 'Cheguei voando do lago!', 'Quack-quack! Tô na área!'],
      waiting: ['Bate as asas quem tá com fome!', 'Que cheirinho crocante!', 'Quack~ tô de olho na cozinha!'],
      impatient: ['Quack?! Ainda nada?', 'Minhas penas tão arrepiando!', 'Chef, socorro, tô faminto!'],
      served: ['Quack!! Mandou muito bem!', 'Crocante do jeito que gosto!', 'Valeu, Chef! ★'],
      favoriteServed: ['BATATINHA!! Quack-quack! ♥', 'Crocância nível máximo!', 'Tô batendo asas de alegria!'],
      eating: ['Crec crec... quack!', 'Melhor que pão no lago!', 'Quack~ maravilhoso!'],
      petGreet: ['Quack! Oi mascote da Chef!', 'Clara é um amor! Quack~ ♥', 'Que companhiazinha top!'],
      wrongDish: ['Quack? Esse prato não é meu!', 'Opa, errou o ninho, Chef!'],
      leavingHappy: ['Quack-tchau! Até já!', 'Vou chamar a turma do lago!'],
      leavingSad: ['Quack triste... vou nadar...', 'Tô indo de bico murcho...']
    },
    chapters: [
      { thresholdVisits: 3, story: 'Quack não deixou nem uma batatinha no prato!', rewardLabel: '+12 moedas', bonusCoins: 12 },
      { thresholdVisits: 7, story: 'Trouxe a turma do lago para conhecer o lugar!', rewardLabel: 'Desbloqueia Bandana + 24 moedas', bonusCoins: 24, cosmeticUnlock: 'hat:bandana' },
      { thresholdVisits: 12, story: 'O lago inteiro agora almoça com você!', rewardLabel: '+40 moedas', bonusCoins: 40 }
    ]
  },
  {
    id: 'bear',
    name: 'Barnabé',
    species: 'Urso',
    favoriteDish: 'dish_steak_salad',
    personality: 'Calmo, gentil e dono de um apetite generoso por pratos bem servidos e grelhados no ponto.',
    favoriteQuote: 'Comida feita com calma e capricho merece a melhor gorjeta da cidade.',
    funFact: 'É carpinteiro nas horas vagas e ajudou a polir os balcões de madeira da vila.',
    dialogues: {
      entering: ['Olá, Chef! Tudo tranquilo?', 'Que belo balcão de madeira!', 'Vim buscar uma boa refeição.'],
      waiting: ['Sem pressa, o bom leva tempo.', 'O aroma da cozinha tá ótimo!', 'Admirando o capricho daqui.'],
      impatient: ['Hmm, meu apetite de urso cresceu...', 'Será que falta muito, Chef?', 'Preciso comer logo...'],
      served: ['Excelente porção! Muito obrigado!', 'Feito com alma, parabéns!', 'Que refeição generosa! ♥'],
      favoriteServed: ['Bife na medida certa! ♥', 'Isso sim é prato de respeito!', 'Merece gorjeta dobrada!'],
      eating: ['Sabor defumado perfeito...', 'Macio e suculento!', 'Muito bem temperado!'],
      petGreet: ['Haha, que bichinho simpático!', 'Oi pequenina Clara! ♥', 'Traz muita paz ao salão!'],
      wrongDish: ['Com licença, Chef, acho que trocou.', 'Esse prato parece ser de outro amigo.'],
      leavingHappy: ['Um abraço, Chef! Tudo ótimo!', 'Nos vemos em breve!'],
      leavingSad: ['Preciso ir, fica pra outra hora...', 'Talvez amanhã eu tenha sorte.']
    },
    chapters: [
      { thresholdVisits: 3, story: 'Barnabé agradeceu com um abraço caloroso.', rewardLabel: '+16 moedas', bonusCoins: 16 },
      { thresholdVisits: 7, story: 'Deixou uma recomendação na prefeitura da cidade!', rewardLabel: 'Desbloqueia Listras Bistrô + 28 moedas', bonusCoins: 28, cosmeticUnlock: 'pattern:stripes' },
      { thresholdVisits: 12, story: 'Barnabé agora traz toda a família urso!', rewardLabel: '+52 moedas', bonusCoins: 52 }
    ]
  },
  {
    id: 'fox',
    name: 'Foxy',
    species: 'Raposa',
    favoriteDish: 'dish_espresso',
    personality: 'Estilosa, curiosa e fã de cafés aromáticos, novidades no cardápio e apresentações impecáveis.',
    favoriteQuote: 'Um espresso perfeito e uma foto linda — esse bistrô é puro charme!',
    funFact: 'Mantém um blog famoso de cafeterias e adora experimentar cada receita recém-lançada.',
    dialogues: {
      entering: ['Oiê! Pronta pro clique perfeito!', 'Que iluminação linda hoje!', 'Cheguei pra conferir as novidades!'],
      waiting: ['Já tô preparando a câmera!', 'Esse lugar é super fotogênico!', 'Quero provar uma maravilha!'],
      impatient: ['A luz boa vai passar...', 'Chef, meu café tá saindo?', 'Quase perdendo a paciência~'],
      served: ['Puro charme! Amei! ★', 'Vai direto pro meu blog!', 'Estética e sabor 10/10! ♥'],
      favoriteServed: ['Espresso dos sonhos!! ♥', 'Aroma divino, foto perfeita!', 'Selo Foxy de Qualidade! ★'],
      eating: ['Que sabor incrível!', 'Combinação super moderna!', 'Chiquérrimo!'],
      petGreet: ['Ai, deixa eu tirar foto do pet!', 'Clara é estrela de capa! ♥', 'Muito fotogênica!!'],
      wrongDish: ['Ops, esse não combina com meu pedido!', 'Acho que não foi esse, Chef!'],
      leavingHappy: ['Postado e aprovado! Beijos!', 'Até o próximo review! ★'],
      leavingSad: ['Sem post hoje... que pena!', 'Tô indo procurar outro café...']
    },
    chapters: [
      { thresholdVisits: 3, story: 'Foxy tirou fotos lindas do seu prato!', rewardLabel: '+14 moedas', bonusCoins: 14 },
      { thresholdVisits: 7, story: 'Seu restaurante virou tendência na cidade!', rewardLabel: 'Desbloqueia Estrelinhas + 30 moedas', bonusCoins: 30, cosmeticUnlock: 'cel:sparkles' },
      { thresholdVisits: 12, story: 'Foxy criou o selo “Aprovado pela Raposa”!', rewardLabel: '+50 moedas', bonusCoins: 50 }
    ]
  },
  {
    id: 'dog',
    name: 'Bolinha',
    species: 'Cachorrinho',
    favoriteDish: 'dish_pizza_margherita',
    personality: 'Entusiasta de coração enorme que abana o rabo sem parar quando sente aroma de comida no ar.',
    favoriteQuote: 'Au-au! Senti o cheiro do forno a lenha lá da esquina e vim correndo!',
    funFact: 'Cumprimenta cada cliente na entrada abanando o rabo em velocidade recorde.',
    dialogues: {
      entering: ['Au-au!! Oi melhor Chef!', 'Vim correndo!! Que cheirinho!', 'Rabo abanando no máximo!'],
      waiting: ['Au! Tô quietinho esperando!', 'Senti cheiro bom da cozinha!', 'Cada segundo vale a pena!'],
      impatient: ['Au... tô quase choramingando...', 'Cadê meu rango, au-au?', 'Minha patinha tá batendo!'],
      served: ['AU-AU!! Obrigado!! ♥', 'Melhor dia da semana!!', 'Tô tão feliz!! ★'],
      favoriteServed: ['PIZZA!! Au-au-au!! ♥', 'Meu sonho quentinho!', 'Você é a melhor Chef!!'],
      eating: ['Nhac nhac nhac! Delícia!', 'Abanando o rabo enquanto como!', 'Bom demais, au!!'],
      petGreet: ['Au-au! Oi amiguinho!!', 'Clara!! Vamos brincar?! ♥', 'Que pet mais legal!!'],
      wrongDish: ['Au? Esse tem cheirinho diferente!', 'Acho que pedi outro, Chef!'],
      leavingHappy: ['Au-tchau! Te amo, bistrô!', 'Volto correndo amanhã! ♥'],
      leavingSad: ['Au... orelhinha caída...', 'Vou indo devagarinho...']
    },
    chapters: [
      { thresholdVisits: 3, story: 'Bolinha abanou o rabo tão rápido que balançou a mesa!', rewardLabel: '+14 moedas', bonusCoins: 14 },
      { thresholdVisits: 7, story: 'Virou o mascote oficial da fila de espera!', rewardLabel: 'Desbloqueia Corações Bordados + 26 moedas', bonusCoins: 26, cosmeticUnlock: 'pattern:hearts' },
      { thresholdVisits: 12, story: 'Melhor amigo da Chef para sempre!', rewardLabel: '+48 moedas', bonusCoins: 48 }
    ]
  }
];
