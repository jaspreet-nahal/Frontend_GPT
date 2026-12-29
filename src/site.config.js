export const site = {
  name: 'EverydayGPT',
  demo: 'https://everydaygptjas.vercel.app/',
  params: '205M',
  paper: {
    title: 'EverydayGPT: Confidence-Gated Routing for Efficient and Safe Hybrid GPT-RAG Conversational QA',
    href: 'https://arxiv.org/abs/2606.11212',
    status: 'Under review at SN Computer Science',
  },
  github: 'https://github.com/jaspreet-nahal/EverydayGPT',
  license: 'https://github.com/jaspreet-nahal/EverydayGPT/blob/main/LICENSE',
  author: {
    name: 'Jaspreet Singh Nahal',
    site: 'https://jaspreetnahal.xyz/',
    email: 'jaspreetnahal100@gmail.com',
  },
  limits: { maxInputChars: 4000, warnAtChars: 1500, historyMessages: 50 },
  suggestions: [
    { emoji: '✈️', text: 'How do airplanes generate enough lift to fly?' },
    { emoji: '🤖', text: 'What is machine learning?' },
    { emoji: '📅', text: 'Why do we have leap years?' },
    { emoji: '🌱', text: 'How do plants turn sunlight into food?' },
    { emoji: '🌋', text: 'How do volcanoes form?' },
    { emoji: '🌈', text: 'What makes a rainbow appear after rain?' },
  ],
};
