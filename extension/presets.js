// Built-in prompt sets. Each line is one prompt; the word before ":" becomes the result's {tag}.
// Your own sets are saved in the panel (Save as set) and can be exported/imported as JSON.
(function (root) {
  'use strict';
  const PRESETS = {
    'Emotions (character sheet)': [
      'happy: Change only the facial expression to a big, genuine smile with bright, happy eyes.',
      'sad: Change only the facial expression to sad: downturned mouth, glossy eyes, inner brows raised.',
      'angry: Change only the facial expression to angry: furrowed brows, narrowed eyes, clenched jaw.',
      'surprised: Change only the facial expression to surprised: wide eyes, raised eyebrows, open mouth.',
      'scared: Change only the facial expression to scared: wide fearful eyes, brows pulled up and together, tense mouth.',
      'disgusted: Change only the facial expression to disgusted: wrinkled nose, raised upper lip, squinting eyes.',
      'laughing: Change only the facial expression to laughing hard: eyes squeezed, mouth wide open.',
      'crying: Change only the facial expression to crying: tears on the cheeks, scrunched brows, trembling mouth.',
      'smug: Change only the facial expression to smug: confident half smirk, one eyebrow raised, half-closed eyes.',
      'confused: Change only the facial expression to confused: one eyebrow raised, lips pursed to one side.',
      'embarrassed: Change only the facial expression to embarrassed: blushing cheeks, awkward smile, eyes looking away.',
      'determined: Change only the facial expression to determined: set jaw, focused eyes, brows slightly lowered.',
    ].join('\n'),
    'Turnaround (angles)': [
      'front: Show the same character from the front, full body, neutral pose.',
      'three_quarter: Show the same character from a three-quarter view, full body, neutral pose.',
      'side: Show the same character in side profile, full body, neutral pose.',
      'back: Show the same character from behind, full body, neutral pose.',
    ].join('\n'),
    'Seasons': [
      'spring: Same scene and camera angle. Make it spring: fresh green leaves, blossoms, soft sunlight.',
      'summer: Same scene and camera angle. Make it a bright summer day: strong sun, blue sky, lush green.',
      'autumn: Same scene and camera angle. Make it autumn: orange and red leaves, low warm light.',
      'winter: Same scene and camera angle. Make it winter: snow on the ground and roofs, overcast sky.',
    ].join('\n'),
    'Product backgrounds': [
      'white: Same product, same angle and size in frame. Pure white seamless background, soft shadow.',
      'marble: Same product, same angle and size in frame. On a white marble counter, soft daylight.',
      'wood: Same product, same angle and size in frame. On a warm wooden table, shallow depth of field.',
      'outdoor: Same product, same angle and size in frame. Outdoors on a stone ledge, golden hour light.',
    ].join('\n'),
  };

  // Default text for the likeness lock, added before each prompt when a source image is attached.
  const LIKENESS =
    'Keep the exact same character: same face and facial features, same hairstyle, skin tone, ' +
    'body proportions, outfit, colors and art style, same framing and background. Change only this:';

  const api = { PRESETS, LIKENESS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BFPresets = api;
})(typeof self !== 'undefined' ? self : this);
