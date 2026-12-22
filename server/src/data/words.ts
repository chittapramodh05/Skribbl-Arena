import { WordCategory } from '../types';

export const WORD_BANK: Record<Exclude<WordCategory, 'mixed'>, string[]> = {
  animals: [
    'elephant', 'penguin', 'giraffe', 'dolphin', 'kangaroo',
    'octopus', 'flamingo', 'crocodile', 'butterfly', 'hedgehog',
    'cheetah', 'panda', 'peacock', 'chameleon', 'squirrel',
    'lobster', 'jellyfish', 'raccoon', 'koala', 'turtle',
    'gorilla', 'owl', 'whale', 'fox', 'zebra',
  ],
  objects: [
    'umbrella', 'telescope', 'guitar', 'bicycle', 'backpack',
    'compass', 'scissors', 'microscope', 'lantern', 'keyboard',
    'headphones', 'stopwatch', 'camera', 'balloon', 'trophy',
    'hammer', 'candle', 'mirror', 'ladder', 'suitcase',
    'hourglass', 'magnet', 'robot', 'rocket', 'anchor',
  ],
  actions: [
    'dancing', 'swimming', 'juggling', 'climbing', 'fishing',
    'painting', 'cooking', 'sleeping', 'skating', 'running',
    'singing', 'surfing', 'yawning', 'sneezing', 'clapping',
    'reading', 'whispering', 'diving', 'laughing', 'marching',
    'cycling', 'rowing', 'camping', 'gardening', 'bowling',
  ],
  food: [
    'pizza', 'pancake', 'hamburger', 'avocado', 'cupcake',
    'spaghetti', 'popcorn', 'broccoli', 'pineapple', 'sandwich',
    'doughnut', 'sushi', 'chocolate', 'watermelon', 'croissant',
    'pretzel', 'strawberry', 'taco', 'waffle', 'ice cream',
    'cheese', 'banana', 'cookie', 'noodles', 'carrot',
  ],
  nature: [
    'volcano', 'rainbow', 'waterfall', 'tornado', 'mountain',
    'cactus', 'lightning', 'snowflake', 'glacier', 'mushroom',
    'sunflower', 'forest', 'island', 'comet', 'crescent',
    'desert', 'eclipse', 'canyon', 'ocean', 'sunrise',
    'thunder', 'bamboo', 'coral', 'feather', 'pebble',
  ],
  places: [
    'castle', 'lighthouse', 'airport', 'pyramid', 'library',
    'hospital', 'stadium', 'bridge', 'bakery', 'museum',
    'cinema', 'windmill', 'harbor', 'igloo', 'carousel',
    'aquarium', 'station', 'school', 'subway', 'farmhouse',
    'carnival', 'temple', 'skyscraper', 'playground', 'cabin',
  ],
  sports: [
    'basketball', 'archery', 'badminton', 'cricket', 'boxing',
    'snowboard', 'gymnastics', 'volleyball', 'hockey', 'baseball',
    'fencing', 'karate', 'tennis', 'soccer', 'golf',
    'skateboard', 'kayaking', 'wrestling', 'sprint', 'frisbee',
    'billiards', 'marathon', 'curling', 'darts', 'hurdles',
  ],
};

export const ALL_WORDS: string[] = Array.from(
  new Set(Object.values(WORD_BANK).flat())
);
