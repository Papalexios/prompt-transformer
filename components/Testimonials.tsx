import React from 'react';
import { StarIcon } from './Icons';

const testimonialData = [
  {
    quote: "This tool is a complete game-changer. The SOTA prompt transformation turns my one-liners into perfectly structured requests. My content quality has skyrocketed, and I'm saving hours every day.",
    name: "Elena Rodriguez",
    title: "Content Strategist",
    avatar: "ER"
  },
  {
    quote: "As a developer, I appreciate efficiency. The prompt optimizer is incredibly powerful. The integration of live search grounding means I get relevant, up-to-date code snippets and technical explanations without leaving the app.",
    name: "Ben Carter",
    title: "Lead Developer",
    avatar: "BC"
  },
  {
    quote: "SOTA Prompt Transformer has streamlined our entire marketing workflow. From brainstorming ad copy with the live chat to generating detailed blog post outlines, it's the most versatile AI tool in our stack. Highly recommended!",
    name: "Aisha Khan",
    title: "Digital Marketer",
    avatar: "AK"
  }
];

const Avatar: React.FC<{ initials: string }> = ({ initials }) => (
  <div className="w-12 h-12 rounded-full flex items-center justify-center bg-gradient-to-br from-purple-600 to-pink-600 text-white font-bold text-lg">
    {initials}
  </div>
);

export const Testimonials: React.FC = () => {
  return (
    <section className="py-16 sm:py-20 animate-fade-in">
      <div className="container mx-auto px-4">
        <div className="text-center max-w-3xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mb-4">
            Trusted by Professionals Worldwide
          </h2>
          <p className="text-lg text-slate-600 dark:text-gray-400">
            Our users are leveraging the power of SOTA prompts to redefine efficiency and creativity in their work.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {testimonialData.map((testimonial, index) => (
            <div
              key={index}
              className="bg-white dark:bg-[#111] p-8 rounded-2xl border border-slate-200 dark:border-white/10 shadow-lg shadow-purple-500/5 transition-all duration-300 hover:scale-[1.03] hover:border-purple-400 dark:hover:border-purple-500/50"
            >
              <div className="flex mb-4">
                {[...Array(5)].map((_, i) => (
                  <StarIcon key={i} className="w-5 h-5 text-yellow-400" />
                ))}
              </div>
              <blockquote className="text-slate-700 dark:text-gray-300 italic">
                "{testimonial.quote}"
              </blockquote>
              <div className="flex items-center mt-6">
                <Avatar initials={testimonial.avatar} />
                <div className="ml-4">
                  <p className="font-bold text-slate-900 dark:text-white">{testimonial.name}</p>
                  <p className="text-sm text-slate-500 dark:text-gray-400">{testimonial.title}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Testimonials;