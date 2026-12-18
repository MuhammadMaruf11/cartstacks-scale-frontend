/* eslint-disable @typescript-eslint/no-explicit-any */

export const StatsSection = ({ content }: any) => (
  <section className="py-16 bg-secondary text-white">
    <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
      {content.statsList?.map((stat: any, index: number) => (
        <div key={index} className="p-6 bg-primary rounded-xl backdrop-blur-sm">
          <h3 className="text-4xl font-black mb-2">{stat.number}</h3>
          <p className=" font-medium">{stat.label}</p>
        </div>
      ))}
    </div>
  </section>
);
