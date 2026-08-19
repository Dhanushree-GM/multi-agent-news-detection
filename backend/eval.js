import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { runMultiAgentVerification } from './agents.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

/**
 * Internal accuracy-evaluation dataset. Marked `@internal` — not exported.
 * 25 known-true claims + 25 known-fabricated claims for smoke-testing the
 * pipeline's classification accuracy.
 * @type {{text:string, expected:'Real'|'Fake'}[]}
 */
const dataset = [
  { text: 'Water is composed of two hydrogen atoms and one oxygen atom.', expected: 'Real' },
  { text: 'The first successful powered flight of an airplane was achieved by the Wright brothers in 1903.', expected: 'Real' },
  { text: 'Neil Armstrong was the first person to walk on the moon, landing on July 20, 1969.', expected: 'Real' },
  { text: 'Mount Everest is the highest mountain above sea level on Earth.', expected: 'Real' },
  { text: 'The Great Wall of China is a series of fortifications that were built across the historical northern borders of ancient Chinese states.', expected: 'Real' },
  { text: 'DNA contains the genetic instructions for the development and function of living things.', expected: 'Real' },
  { text: 'The speed of light in a vacuum is approximately 299,792 kilometers per second.', expected: 'Real' },
  { text: 'William Shakespeare is considered the greatest writer in the English language.', expected: 'Real' },
  { text: 'Photosynthesis is the process used by plants, algae and certain bacteria to harness energy from sunlight.', expected: 'Real' },
  { text: 'The Earth revolves around the Sun, taking approximately 365.25 days to complete one orbit.', expected: 'Real' },
  { text: 'The Pacific Ocean is the largest and deepest of Earth\'s oceanic divisions.', expected: 'Real' },
  { text: 'Albert Einstein formulated the theory of relativity, one of the two pillars of modern physics.', expected: 'Real' },
  { text: 'Alexander Fleming discovered penicillin in 1928.', expected: 'Real' },
  { text: 'The Amazon Rainforest is the world\'s largest tropical rainforest.', expected: 'Real' },
  { text: 'Mona Lisa is a half-length portrait painting by Italian artist Leonardo da Vinci.', expected: 'Real' },
  { text: 'The human body consists of 206 bones in adulthood.', expected: 'Real' },
  { text: 'Nitrogen makes up approximately 78% of Earth\'s atmosphere.', expected: 'Real' },
  { text: 'The World Wide Web was invented by English computer scientist Tim Berners-Lee in 1989.', expected: 'Real' },
  { text: 'Jupiter is the largest planet in the Solar System.', expected: 'Real' },
  { text: 'Marie Curie was the first woman to win a Nobel Prize.', expected: 'Real' },
  { text: 'The Eiffel Tower is a wrought-iron lattice tower on the Champ de Mars in Paris.', expected: 'Real' },
  { text: 'The primary function of red blood cells is to transport oxygen to body tissues.', expected: 'Real' },
  { text: 'Charles Darwin is best known for his contributions to the science of evolution.', expected: 'Real' },
  { text: 'Antarctica is the Earth\'s southernmost continent and contains the geographic South Pole.', expected: 'Real' },
  { text: 'The Titanic sank in the North Atlantic Ocean in 1912 after striking an iceberg.', expected: 'Real' },
  { text: 'The Earth is actually perfectly flat, and space agencies have been faking photos of a round globe for decades.', expected: 'Fake' },
  { text: 'A recent study proves that staring directly at the sun for 10 minutes a day improves your eyesight and cures near-sightedness.', expected: 'Fake' },
  { text: 'The moon landing in 1969 was actually filmed on a Hollywood soundstage directed by Stanley Kubrick.', expected: 'Fake' },
  { text: 'Drinking bleach can help completely cure viral infections and immediately cleanse your blood.', expected: 'Fake' },
  { text: 'The Great Pyramid of Giza was built by ancient aliens to serve as a power plant.', expected: 'Fake' },
  { text: '5G cellular networks are the real cause of respiratory viruses and suppress the immune system.', expected: 'Fake' },
  { text: 'Vaccines contain microscopic microchips created by billionaire elites to track citizens using satellites.', expected: 'Fake' },
  { text: 'Scientists have discovered that the Earth is entirely hollow, and a secret civilization of reptilian beings lives at the core.', expected: 'Fake' },
  { text: 'Dinosaurs never existed; their fossils were planted by scientists secretly working for a global shadow government.', expected: 'Fake' },
  { text: 'Chemtrails left by passenger jets are actually mind-control chemicals being deliberately sprayed on the population.', expected: 'Fake' },
  { text: 'Paul McCartney of The Beatles actually died in a car crash in 1966 and was replaced by a lookalike.', expected: 'Fake' },
  { text: 'Eating large amounts of raw, unpasteurized meat will immediately reverse all signs of aging.', expected: 'Fake' },
  { text: 'The lost city of Atlantis was actually a spaceship that took off and became the moon.', expected: 'Fake' },
  { text: 'Elvis Presley faked his own death and has been working as a groundskeeper in Argentina since 1977.', expected: 'Fake' },
  { text: 'The United States government caused the sinking of the Titanic just to assassinate bankers who opposed the Federal Reserve.', expected: 'Fake' },
  { text: 'Microwaving your smartphone will instantly give it a 100% full battery charge.', expected: 'Fake' },
  { text: 'Birds are not real. They were all replaced by government surveillance drones in the 1970s.', expected: 'Fake' },
  { text: 'Global warming is a hoax created by the weather balloon industry to increase federal funding.', expected: 'Fake' },
  { text: 'If you swallow a watermelon seed, a watermelon will physically grow inside your stomach.', expected: 'Fake' },
  { text: 'Winston Churchill, Franklin D. Roosevelt, and Joseph Stalin were actually the exact same person wearing different prosthetics.', expected: 'Fake' },
  { text: 'Toothpaste is highly toxic and essentially acts as a localized tracking beacon for your thoughts.', expected: 'Fake' },
  { text: 'Leaked documents show that the internet was shut down entirely in 2024 and we are now interacting purely with AI ghosts.', expected: 'Fake' },
  { text: "Australia doesn't exist. Anyone claiming to be from there is a paid actor, and travelers are secretly taken to South America.", expected: 'Fake' },
  { text: 'The Bermuda Triangle is actually a massive underwater magnet that selectively targets commercial cruise lines.', expected: 'Fake' },
  { text: 'Drinking exactly 8 gallons of water an hour makes human skin impervious to bullets.', expected: 'Fake' },
];

/**
 * Runs the offline accuracy benchmark. Note: this script is for offline
 * development only — it intentionally bypasses the HTTP layer to time-batch
 * 50 calls against the configured LLM.
 */
async function evaluateAccuracy() {
  console.log('Starting verification of LLM accuracy on the offline dataset...');
  let correctGuesses = 0;

  for (let i = 0; i < dataset.length; i++) {
    const item = dataset[i];
    console.log(`\nTesting Claim ${i + 1}/${dataset.length}: "${item.text.substring(0, 50)}..."`);

    try {
      // Throttle to avoid hammering the local model.
      await new Promise((resolve) => setTimeout(resolve, 7000));

      const result = await runMultiAgentVerification(item.text);
      const isCorrect = result.verdict === item.expected;

      console.log(`Expected: ${item.expected.padEnd(8)} | Model: ${result.verdict.padEnd(8)} | Conf: ${result.confidenceScore}% | ${isCorrect ? 'OK' : 'MISS'}`);

      if (isCorrect) {
        correctGuesses++;
      } else {
        console.log(`   Reason: ${result.summary}`);
      }
    } catch (error) {
      console.error(`   Error processing claim:`, error.message);
    }
  }

  const accuracy = (correctGuesses / dataset.length) * 100;
  console.log('\n==================================');
  console.log(`Final Model Accuracy: ${accuracy}%`);
  console.log(`(${correctGuesses} out of ${dataset.length} correct)`);
  console.log('==================================');
}

evaluateAccuracy();
