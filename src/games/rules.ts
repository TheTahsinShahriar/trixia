// How to play, per game. Written to match how each game here actually plays (its variant and house rules),
// so a rule listed here is a rule the game enforces.
export type Rules = {
  /** One line: how you win. */
  goal: string;
  /** The turn-by-turn rules, in the order you meet them. */
  rules: string[];
  /** Extra named sections, such as game modes. */
  more?: { title: string; items: string[] }[];
  /** Controls worth knowing, especially on touch screens. */
  controls?: string[];
};

export const RULES: Record<string, Rules> = {
  chess: {
    goal: "Checkmate the other king: put it in check with no way out.",
    rules: [
      "White moves first. Each piece moves its own way; you can't move into check.",
      "Castling, en passant and promotion all work. Pick the piece you want when a pawn promotes.",
      "Stalemate, threefold repetition, the fifty-move rule and not enough material to mate are draws.",
    ],
    controls: ["Tap a piece to see where it can go, then tap a highlighted square."],
  },
  checkers: {
    goal: "Take all of your opponent's pieces, or leave them with no move.",
    rules: [
      "8×8 board. Pieces move one square diagonally forward onto dark squares.",
      "Capturing is compulsory: jump a diagonal neighbour into the empty square behind it. Keep jumping if you can.",
      "Men only capture forwards. Reach the far row to become a king, which moves and captures both ways.",
      "Fifty king moves in a row with no capture is a draw.",
    ],
    controls: ["Tap a piece, then each landing square in turn for a multi-jump."],
  },
  draughts: {
    goal: "Take all of your opponent's pieces, or leave them with no move.",
    rules: [
      "International rules on a 10×10 board, twenty pieces each.",
      "Men move one square diagonally forward, but may capture backwards too.",
      "Capturing is compulsory, and you must take the route that captures the most pieces.",
      "Kings fly: they move and capture any distance along a diagonal.",
      "Fifty king moves in a row with no capture is a draw.",
    ],
    controls: ["Tap a piece, then each landing square in turn for a multi-jump."],
  },
  ludo: {
    goal: "Bring all four of your tokens around the board and into home.",
    rules: [
      "Roll a six to bring a token out of your yard onto your start square.",
      "Move one token by the number you roll. Tokens travel clockwise, then up your coloured home column.",
      "Land on an opponent's token to send it back to their yard. Star squares are safe: nobody can be captured there.",
      "Roll again after a six, a capture, or getting a token home. Three sixes in a row ends your turn.",
      "You need the exact roll to reach home.",
      "The first player home wins. With more players, the rest play on for places.",
    ],
  },
  carrom: {
    goal: "Classic: pocket all of your coins first. Freestyle: score the most points.",
    rules: [
      "Pick a mode at the start. Place the striker on your baseline (it can't sit on a coin) and flick it at the coins.",
      "Pocket a coin that counts for you and you shoot again.",
      "The red queen must be covered: pocket a coin of your own on the very next shot, or the queen goes back to the centre.",
      "Pocketing the striker is a foul: one coin you've pocketed returns to the centre and your turn ends.",
    ],
    more: [
      { title: "Classic", items: ["White plays the white coins, Black the black ones. Pocketing theirs scores for them.", "A covered queen is worth 3. You can't win while your queen is waiting to be covered."] },
      { title: "Freestyle", items: ["Every coin counts for whoever pockets it: white 20, black 10, covered queen 50.", "Any coin can cover the queen. If the queen goes in last, it counts straight away.", "When the board is clear, the most points wins."] },
    ],
    controls: [
      "Slide the striker sideways (or use the slider under the board, or the arrow keys) to place it.",
      "Pull back from the striker, or from anywhere on the board, and let go to shoot. The further you pull, the harder the shot.",
      "The guide shows where the striker first makes contact and which way that coin will go.",
      "Let go near where you started to cancel a shot.",
    ],
  },
  "snakes-ladders": {
    goal: "Be the first to reach square 100.",
    rules: [
      "Pick a map, then everyone picks a colour.",
      "Roll and move that many squares. Land at the foot of a ladder to climb it; land on a snake's head to slide down.",
      "Rolling a six gives you another roll.",
      "You need the exact roll to land on 100. Overshoot and you stay put.",
    ],
  },
  "last-card": {
    goal: "Be the first to play every card in your hand.",
    rules: [
      "Play a card that matches the top card's colour, number or symbol. Wild cards go on anything and let you pick the colour.",
      "Skip jumps the next player. Reverse changes direction (with two players, it acts as a skip).",
      "Can't play? Draw. If the card you drew can be played, you may play it or pass.",
      "Down to one card? Tap Last card! as you play. If someone catches you before the next player moves, you draw 2. This applies in every mode.",
    ],
    more: [
      { title: "Classic", items: ["+2 and wild +4 make the next player draw and lose their turn."] },
      {
        title: "Merciless",
        items: [
          "Draw cards stack: answer one with a draw card of equal or higher value to pass the total on. Otherwise you take the lot.",
          "A 168-card deck. Bigger draws: +4 in colours, plus wild +6 and wild +10. There are no plain wilds.",
          "Wild reverse +4: changes direction, then the player who now comes next must draw 4 (or stack).",
          "Skip all: everyone else is skipped and you play again.",
          "Discard all: also throw away every other card of that colour in your hand.",
          "Colour roulette: the next player names a colour, then draws until that colour turns up and loses their turn.",
          "7–0: play a 7 to swap hands with a player you choose. Play a 0 and everyone passes their hand to the next player in the direction of play.",
          "When you can't play, you keep drawing until you can.",
          "Hold 25 cards and you're out of the game.",
        ],
      },
      {
        title: "Flip",
        items: [
          "Every card has a light side and a dark side; everyone plays the side that's showing. The game starts light.",
          "Light side: +1, Skip, Reverse, Wild and Wild +2. Dark side: +5, Skip everyone (you go again), Reverse, Wild and Wild draw colour (the next player draws until they turn up the colour you named).",
          "A Flip card turns everything over: every hand, the deck and the discard pile. You always see the other side of everyone else's cards.",
        ],
      },
      {
        title: "All Wild",
        items: [
          "Every card is wild, so you can always play. No colours or numbers: Wild, Skip, Skip two, Reverse, +2, +4, Targeted +2 and Forced swap.",
          "+2 and +4 make the next player draw and lose their turn. Skip two jumps the next two players.",
          "Targeted +2: pick any player to draw 2. Forced swap: swap hands with a player you choose.",
        ],
      },
    ],
    controls: ["On one device, tap Show hand when it's your turn so nobody else peeks."],
  },
  reversi: {
    goal: "Have more discs of your colour when the board fills up or nobody can move.",
    rules: [
      "Black moves first. Place a disc so it traps a straight line of your opponent's discs between it and another of yours.",
      "Every trapped disc, in every direction, flips to your colour.",
      "If you have no move that flips something, you pass.",
    ],
  },
  mancala: {
    goal: "Collect the most seeds in your store (the long pit on your right).",
    rules: [
      "Kalah rules: six pits a side, four seeds in each.",
      "Pick one of your pits. Its seeds are sown one by one into the following pits anticlockwise, including your store but skipping your opponent's.",
      "If your last seed lands in your store, you go again.",
      "If it lands in an empty pit on your side, you capture it and every seed in the pit opposite.",
      "When one side runs out of seeds, the other player banks everything left on their side.",
    ],
    controls: ["On a phone the board stands upright: your pits are on the left, your store at the bottom."],
  },
  "dots-boxes": {
    goal: "Claim the most boxes.",
    rules: [
      "Take turns drawing one line between two neighbouring dots.",
      "Draw the fourth side of a box to claim it, and draw again.",
      "Try not to draw a box's third side: that hands it to the next player.",
    ],
  },
  "chinese-checkers": {
    goal: "Be the first to move all ten of your pieces into the opposite point of the star.",
    rules: [
      "Move one piece to a neighbouring hole, or jump over any single piece (yours or anyone's) into the empty hole behind it.",
      "Jumps chain: keep hopping as long as you can, then stop wherever you like.",
      "Nothing is captured. Pieces stay on the board.",
      "If someone's pieces are parked in your target point, it still counts as filled once every hole is taken and at least one piece in it is yours.",
    ],
  },
  yacht: {
    goal: "Score the most points after 13 rounds.",
    rules: [
      "Each turn, roll five dice up to three times. Between rolls, tap any dice to keep them.",
      "Then put the result in one empty box on your score sheet. Each box is used once, even if it scores 0.",
      "Upper boxes (Ones to Sixes) score the dice showing that number. Reach 63 or more there for a 35-point bonus.",
      "Three and four of a kind score all five dice. Full house is 25, small straight (four in a row) 30, large straight (five in a row) 40.",
      "Yacht, five of a kind, is 50. Chance scores the total of any roll.",
    ],
  },
  dominoes: {
    goal: "Be the first to play all of your tiles.",
    rules: [
      "Double-six set. Seven tiles each with two players, five with three or four. The rest form the boneyard.",
      "Play a tile that matches the number at either open end of the line.",
      "Can't play? Draw from the boneyard until you can. When it's empty, pass.",
      "If nobody can play, the game is blocked and the lowest total of pips in hand wins.",
    ],
    controls: ["If a tile fits both ends, tap Here on the end you want."],
  },
  "word-tiles": {
    goal: "Score the most points by making words on a shared letter grid.",
    rules: [
      "Pick a board: Small 7×7, Medium 10×10 or Large 13×13. It starts empty.",
      "On your turn, write any letter in any empty square.",
      "If your letter makes a word through it (single letters A and I count), you score a point for every letter of the longest one. Words count across, down and diagonally, read in either direction.",
      "Only the longest word counts each turn, and the same word can score again later. TEN + T makes TENT for 4; then A before TE makes ATE for 3; then G before ATE makes GATE for 4.",
      "The game ends when the board is full. Most points wins.",
    ],
    controls: ["Tap a square, then type or tap a letter. You see the word it makes before you place it."],
  },
  backgammon: {
    goal: "Be the first to move all fifteen of your checkers home and bear them off.",
    rules: [
      "Roll two dice and move checkers that many points, one die at a time. Light moves anticlockwise toward the bottom right; Dark the opposite way.",
      "You can land on any point that doesn't hold two or more of the other player's checkers. Landing on a lone checker hits it: it goes to the bar.",
      "Checkers on the bar must come back in, on the far side of the board, before anything else can move.",
      "Doubles are played four times. You must use both dice if you can; if only one can be used, it must be the larger.",
      "Once all your checkers are in your home quarter, bear them off with exact rolls, or a higher roll from your furthest-back point.",
    ],
    controls: ["Roll, then tap a checker and tap a highlighted point. Bear off by tapping your tray on the right."],
  },
  hex: {
    goal: "Connect your two sides of the board with an unbroken chain of your hexes.",
    rules: [
      "Red joins top to bottom, blue joins left to right. Take turns claiming one empty hex.",
      "Hexes touch along six sides. The board can't fill up without someone connecting, so there are no draws.",
      "Two hexes with two shared empty neighbours between them form a bridge: if one is blocked, take the other.",
    ],
  },
  "wall-race": {
    goal: "Be the first to get your pawn to the opposite side of the board.",
    rules: [
      "On your turn, either step one square up, down, left or right, or put down one of your ten walls.",
      "A wall is two squares long and blocks movement between them. Walls can't overlap or cross, and can never cut a player off from their goal completely.",
      "If the other pawn is next to you, jump over it. If a wall or the edge is behind it, step diagonally past it instead.",
    ],
    controls: ["Tap a highlighted square to move. For a wall, tap Wall, choose Across or Down, tap where it goes, then Place."],
  },
  "border-flags": {
    goal: "Claim five flags, or three flags side by side.",
    rules: [
      "The deck has cards 1 to 10 in six colours. Each turn, play a card to your side of any open flag, then draw.",
      "Each side of a flag takes three cards. When both sides are full, the stronger set claims the flag.",
      "A flag is also claimed early when one side is full and no cards left unplayed could beat it.",
      "From strongest: a colour run (three in a row, same colour), three of a kind, three of one colour, a run in mixed colours, then anything. Equal sets go by total value, then to whoever finished their side first.",
      "If the cards run out first, whoever holds more flags wins.",
    ],
    controls: ["Tap a card in your hand, then tap a flag."],
  },
  cribbage: {
    goal: "Be the first to peg 121 points.",
    rules: [
      "Each player gets six cards and puts two face down in the dealer's crib. A starter card is cut; a jack scores 2 for the dealer.",
      "Pegging: take turns playing cards, keeping a running count up to 31 (picture cards are 10, aces 1). Score 2 for making 15 or 31, 2 for a pair (6 for three, 12 for four), and the length of any run in the last cards played.",
      "If you can't play without passing 31, you can't go: the other player carries on, and whoever plays last scores 1. The count then starts again.",
      "The count: each hand, with the starter, scores 2 per combination making 15, 2 per pair, runs, a flush (4, or 5 with the starter) and 1 for the jack of the starter's suit. Non-dealer counts first, then dealer, then the crib.",
      "The deal alternates. The game ends the moment anyone reaches 121.",
    ],
    controls: ["Pick two cards and tap To the crib. During pegging, tap a card to play it."],
  },
  "go-fish": {
    goal: "Collect the most books (all four cards of one rank).",
    rules: [
      "Seven cards each with two players, five with three or four.",
      "On your turn, ask a player for a rank you already hold. If they have any, they hand them all over and you ask again.",
      "If not, they say Go fish: draw from the pile. Drawing the rank you asked for lets you go again.",
      "Lay down each book as soon as you complete it. If your hand empties, you draw a card.",
      "The game ends when all 13 books are made.",
    ],
    controls: ["Tap a card to ask for its rank, then tap the player to ask."],
  },
  flip: {
    goal: "Be the first to play every card in your hand.",
    rules: [
      "Every card has two faces: a light side and a dark side. Everyone plays the side that's showing. The game starts on the light side.",
      "Play a card that matches the colour, number or symbol on top of the discard pile. Wilds go on anything and let you pick the colour.",
      "Light side: +1 makes the next player draw one and miss their turn, Skip jumps them, Reverse changes direction (a skip with two players), Wild +2 makes them draw two.",
      "Dark side: +5 makes the next player draw five, Skip everyone gives you another turn, Wild draw colour makes the next player draw until they turn up the colour you named.",
      "A Flip card turns everything over: every hand, the deck and the discard pile. The flip card's other face sets the new colour.",
      "You always see the other side of everyone else's cards, so you know what they'd hold after a flip.",
      "Can't (or don't want to) play? Draw a card. If it can be played you may play it, or keep it and pass.",
    ],
    controls: ["On one device, tap Show hand when it's your turn so nobody else peeks."],
  },
  "crazy-eights": {
    goal: "Be the first to play every card in your hand.",
    rules: [
      "Seven cards each with two players, five with three or four. One card starts the discard pile (never an eight).",
      "Play a card that matches the top card's suit or rank.",
      "Eights are wild: play one any time and call the suit the next player must follow.",
      "Can't play? Draw one card at a time until you can. When the stock runs out, the discard pile is reshuffled into it.",
      "If nobody can play and there's nothing left to draw, the fewest cards in hand wins.",
    ],
  },
  hearts: {
    goal: "Have the lowest score when someone reaches 100.",
    rules: [
      "Four players, 13 cards each. Before each hand, pass three cards: left, then right, then across, then no passing.",
      "Whoever holds the two of clubs leads it. Follow suit if you can; otherwise play anything.",
      "The highest card of the suit led takes the trick and leads the next. Aces are high and there are no trumps.",
      "Each heart you take is 1 point and the queen of spades is 13.",
      "You can't lead hearts until a heart (or the queen of spades) has been played, unless you have nothing else.",
      "No points on the first trick: if you can't follow suit, play something that isn't a heart or the queen.",
      "Take all 26 points in a hand to shoot the moon: everyone else gets 26 instead.",
    ],
    controls: ["To pass, tap three cards, then the Pass button."],
  },
  spades: {
    goal: "Your partnership reaches 300 first. You partner the player sitting opposite.",
    rules: [
      "Four players, 13 cards each. Everyone bids how many tricks they expect to take; partners' bids add up to the team's contract.",
      "Bid nil to take no tricks at all: +100 if you manage it, -100 if you don't.",
      "Follow suit if you can. Spades are always trumps: the highest spade takes the trick, otherwise the highest card of the suit led.",
      "Spades can't be led until one has been played, unless you hold only spades.",
      "Make your contract to score 10 per trick bid, plus 1 for each extra trick (a bag). Miss it and lose 10 per trick bid.",
      "Every 10 bags costs 100 points. A team that falls to -200 loses.",
    ],
  },
  "gin-rummy": {
    goal: "Reach 100 points first.",
    rules: [
      "Ten cards each. On your turn, draw the top card of the stock or the discard pile, then discard one.",
      "Melds are sets (three or four of a rank) or runs (three or more in a row in one suit; ace is low).",
      "Cards outside melds are deadwood: aces count 1, number cards their value, faces 10. Your melds are grouped for you.",
      "Knock when your deadwood is 10 or less. Your opponent then lays off what they can onto your melds.",
      "A knock scores the difference in deadwood. If the defender ties or beats it, that's an undercut: 25 plus the difference to them.",
      "Gin is knocking with no deadwood at all: 25 plus your opponent's deadwood, and they can't lay off.",
      "You can't throw back the card you just took from the discard pile. If only two cards are left in the stock, the hand is dead.",
    ],
    controls: ["Tap the stock or the discard pile to draw, then tap a card and choose Discard or Knock."],
  },
  "sea-battle": {
    goal: "Sink all five of your opponent's ships before they sink yours.",
    rules: [
      "Each fleet has ships of length 5, 4, 3, 3 and 2, in straight lines that never touch. Shuffle until you like the layout.",
      "Take turns firing one shot at a square of your opponent's waters. Red means a hit, a small dot a miss.",
      "A ship sinks when every square of it has been hit, and is then shown on the board.",
    ],
  },
  gomoku: {
    goal: "Be the first to get five or more stones in an unbroken line.",
    rules: [
      "Black plays first on a 15×15 board. Take turns placing one stone on any empty point.",
      "Lines count across, down and diagonally. Stones never move or get captured.",
    ],
  },
  morris: {
    goal: "Reduce your opponent to two pieces, or leave them with no legal move.",
    rules: [
      "Each player has nine pieces. First, take turns placing them on empty points.",
      "Three of your pieces in a line along the board makes a mill. Each new mill lets you remove one of your opponent's pieces.",
      "Once everything is placed, slide one piece per turn along a line to a neighbouring empty point.",
      "With only three pieces left, you can fly: move a piece to any empty point.",
    ],
  },
  "connect-four": {
    goal: "Be the first to line up four of your discs.",
    rules: [
      "Drop a disc into a column. It falls to the lowest empty slot.",
      "Four in a row counts across, down or diagonally. A full board with no line is a draw.",
    ],
  },
  "mini-golf": {
    goal: "Finish the six holes in the fewest strokes.",
    rules: [
      "Players take turns putting. Whoever is still out keeps taking turns until every ball is in the hole.",
      "Walls bounce, red bumpers bounce harder, and sand slows the ball down.",
      "Roll into water and it's one penalty stroke, played again from where you were.",
      "A ball rolling too fast skims over the cup. Hit it softly to drop it in.",
      "After eight strokes on a hole you pick up and score eight.",
    ],
    controls: ["Drag back from anywhere on the course, the further the harder, and let go to putt. Let go where you started to cancel."],
  },
  stones: {
    goal: "Score the most points over four ends.",
    rules: [
      "Each end, both players slide four stones down the ice, taking turns.",
      "When all eight are down, whoever has the stone nearest the centre scores a point for each of their stones nearer than the other player's best.",
      "Stones knock each other about, so you can clear a stone out of the way or guard your own.",
      "Stones that stop short of the red line, or slide off the ice, are taken off.",
      "Whoever scores an end throws first in the next, so the other player gets the last stone.",
    ],
    controls: ["Drag back from anywhere and let go to slide. The further you pull, the harder it goes; the ghost ring shows where it would stop on open ice."],
  },
  bowling: {
    goal: "Score the most over ten frames.",
    rules: [
      "Each frame you get two balls to knock down all ten pins. Bowlers take whole frames in turn.",
      "A strike (all ten with the first ball) scores 10 plus your next two balls. A spare (all ten with two) scores 10 plus your next ball.",
      "In the tenth frame a strike or spare earns extra balls, up to three. A perfect game is 300.",
    ],
    controls: ["Set where you stand with the slider and pick a hook, then drag back from the ball and let go. Pull further for a faster ball. On a tall screen the lane stands upright."],
  },
  darts: {
    goal: "Score the most over eight visits of three darts.",
    rules: [
      "Each segment scores its number. The thin outer ring doubles it, the thin inner ring trebles it.",
      "The outer bull is 25 and the bullseye 50. Off the board scores nothing.",
      "Treble 20 is the big one: 60 a dart.",
    ],
    controls: ["Press and hold to aim: the crosshair sways like a real hand, and the longer you hold, the more it shakes. Let go to throw. On a touch screen the crosshair sits above your finger so you can see it."],
  },
  archery: {
    goal: "Score the most over four ends of three arrows.",
    rules: [
      "You shoot from 18, 30, 50 and then 70 metres, so the target gets smaller every end.",
      "Rings score 10 in the middle down to 1 at the edge. An inner ten is an X, which breaks ties.",
      "Each end has its own wind, the same for everyone. It pushes every arrow sideways, more at longer range, so aim off.",
    ],
    controls: ["Press and hold to draw: the sight sways with your breathing and shakes if you hold too long. Let go to loose."],
  },
  "tic-tac-toe": {
    goal: "Get three of your marks in a row.",
    rules: ["Take turns marking an empty square. Rows, columns and diagonals all count. A full board with no line is a draw."],
  },
  sudoku: {
    goal: "Fill the grid so every row, column and 3×3 box holds the digits 1 to 9 once each.",
    rules: ["Some digits are given and can't be changed. Every puzzle has one solution, and you can reason your way to it without guessing."],
    controls: ["Tap a cell, then a number. On a keyboard, type a digit; Backspace clears the cell."],
  },
  "ball-sort": {
    goal: "Sort the balls so each tube holds a single colour.",
    rules: [
      "Tap a tube to pick up its top ball, then tap another tube to drop it there.",
      "A ball can only go onto a ball of the same colour, or into an empty tube. Each tube holds four.",
    ],
  },
  minesweeper: {
    goal: "Open every square that isn't a mine.",
    rules: [
      "Your first tap is always safe.",
      "A number tells you how many of the eight squares around it hide mines.",
      "Flag squares you're sure are mines. Tap a number whose mines are all flagged to open the rest around it.",
    ],
    controls: ["Right-click, long-press, or switch on Flag mode to place a flag."],
  },
  "2048": {
    goal: "Merge tiles until you make a 2048 tile.",
    rules: [
      "Every move slides all tiles as far as they go in one direction.",
      "Two tiles with the same number merge into one with their sum.",
      "A new 2 or 4 appears after each move. The game ends when no move is possible.",
    ],
    controls: ["Swipe on a touch screen, or use the arrow keys or WASD."],
  },
  solitaire: {
    goal: "Move all 52 cards up to the four foundations, ace to king in each suit.",
    rules: [
      "Seven columns are dealt with the top card face up. Build columns down in alternating colours: a red 6 on a black 7.",
      "You can move a face-up card with everything on top of it. Only a king (or a run starting with one) can fill an empty column.",
      "Tap the stock to turn one card onto the waste. When the stock runs out, tap it to turn the waste back over.",
      "Turning a column's last hidden card face up is usually the best move you have.",
    ],
    controls: ["Tap a card to move it: it goes to a foundation if it can, otherwise to the first column that takes it. Undo as often as you like. Finish appears once every card is face up."],
  },
  "word-guess": {
    goal: "Find the hidden five-letter word in six guesses.",
    rules: [
      "Each guess must be a real five-letter word.",
      "Green: the letter is in the word, in that spot. Amber: it's in the word, somewhere else. Grey: it isn't in the word.",
      "Letters can repeat. The keyboard shows what you've learned about each letter.",
    ],
    controls: ["Type on your keyboard or tap the keys on screen. Enter checks your guess."],
  },
  nonograms: {
    goal: "Fill in squares so every row and column matches its clue, revealing a picture.",
    rules: [
      "Each clue lists the runs of filled squares in that line, in order. 3 1 means three filled in a row, a gap of at least one, then one more.",
      "Clues turn grey once their line matches.",
      "Any grid that fits every clue counts as solved.",
    ],
    controls: ["Tap or drag to fill. Right-click, or switch to Cross, to mark squares you know are empty. Press a marked square to clear it."],
  },
  "lights-out": {
    goal: "Switch off every light.",
    rules: [
      "Pressing a light flips it and the lights directly above, below, left and right of it.",
      "Pressing the same light twice undoes it, so order doesn't matter. Every level can be solved.",
      "Levels get harder as you go.",
    ],
  },
  "code-breaker": {
    goal: "Work out the secret code of four colours in ten guesses.",
    rules: [
      "The code uses six colours, and a colour can appear more than once.",
      "After each guess, a solid dot means a right colour in the right place. A ring means a right colour in the wrong place.",
      "The dots don't say which pegs they belong to.",
    ],
    controls: ["Tap colours to fill the guess from the left; tap a peg to clear it. Check to submit."],
  },
  "tile-shift": {
    goal: "Put the numbered tiles back in order, with the gap in the bottom-right corner.",
    rules: ["Tap a tile next to the gap to slide it in. Every shuffle can be solved."],
  },
};
