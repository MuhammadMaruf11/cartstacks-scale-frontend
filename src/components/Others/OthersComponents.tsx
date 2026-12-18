/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";

interface Props {
  data: any;
  type: string;
}

export default function OthersComponents({ data, type }: Props) {
  return (
    <div className="">
      <p className="text-sm text-slate-500 mb-4">
        <Link className="text-blue-400" href="/">
          Home
        </Link>{" "}
        &gt; {data.title}
      </p>
      <h1 className="text-2xl font-bold mb-4">{data.title}</h1>

      {/* Intro section (Common) */}
      <p className="text-slate-700 leading-relaxed mb-8">{data.intro}</p>

      {/* Privacy Policy Logic */}
      {type === "privacy" && (
        <>
          {/* Dynamic Sections */}
          {data.sections.map((section: any, index: number) => (
            <section key={section.id} className="mb-8">
              <h2 className="text-xl font-bold mb-3 bg-blue-50 p-2 rounded flex items-center">
                {index + 1}. {section.title}
              </h2>
              <p className="text-slate-700 leading-relaxed mb-2">
                {section.description}
              </p>

              {section.points && (
                <ul className="list-disc pl-5 space-y-1 mb-2">
                  {section.points.map((point: string, i: number) => (
                    <li key={i} className="text-slate-700">
                      {point}
                    </li>
                  ))}
                </ul>
              )}

              {section.note && (
                <p className="font-semibold text-slate-800 mt-2">
                  {section.note}
                </p>
              )}
              {section.footer && (
                <p className="text-slate-700 mt-2">{section.footer}</p>
              )}
            </section>
          ))}

          {/* Payment Guideline Section */}
          <section className="mb-8 border-t pt-6 border-border-subtle">
            <h2 className="text-xl font-bold mb-3">
              💳 {data.paymentGuideline.title}
            </h2>
            <ul className="list-disc pl-5 space-y-1 mb-4">
              {data.paymentGuideline.methods.map(
                (method: string, i: number) => (
                  <li key={i} className="text-slate-700">
                    {method}
                  </li>
                ),
              )}
            </ul>
            <h3 className="font-semibold mb-2">Product Pricing:</h3>
            <ul className="list-disc pl-5 space-y-1">
              {data.paymentGuideline.pricing.map((price: string, i: number) => (
                <li key={i} className="text-slate-700 italic">
                  {price}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      {type === "terms" && (
        <>
          {/* Dynamic Sections */}
          {data.sections.map((section: any, index: number) => (
            <section key={section.id} className="mb-8">
              <h2 className="text-xl font-bold mb-3 bg-blue-50 p-2 rounded flex items-center">
                {index + 1}. {section.title}
              </h2>
              <p className="text-slate-700 leading-relaxed mb-2">
                {section.description}
              </p>

              {section.points && (
                <ul className="list-disc pl-5 space-y-1 mb-2">
                  {section.points.map((point: string, i: number) => (
                    <li key={i} className="text-slate-700">
                      {point}
                    </li>
                  ))}
                </ul>
              )}

              {section.note && (
                <p className="font-semibold text-slate-800 mt-2">
                  {section.note}
                </p>
              )}
              {section.footer && (
                <p className="text-slate-700 mt-2">{section.footer}</p>
              )}
            </section>
          ))}
        </>
      )}
      {type === "booking" && (
        <>
          {/* Dynamic Sections */}
          {data.sections.map((section: any, index: number) => (
            <section key={section.id} className="mb-8">
              <h2 className="text-xl font-bold mb-3 bg-blue-50 p-2 rounded flex items-center">
                {index + 1}. {section.title}
              </h2>
              <p className="text-slate-700 leading-relaxed mb-2">
                {section.description}
              </p>

              {section.points && (
                <ul className="list-disc pl-5 space-y-1 mb-2">
                  {section.points.map((point: string, i: number) => (
                    <li key={i} className="text-slate-700">
                      {point}
                    </li>
                  ))}
                </ul>
              )}

              {section.note && (
                <p className="font-semibold text-slate-800 mt-2">
                  {section.note}
                </p>
              )}
              {section.footer && (
                <p className="text-slate-700 mt-2">{section.footer}</p>
              )}
            </section>
          ))}
        </>
      )}
      {type === "refund" && (
        <>
          {/* Dynamic Sections */}
          {data.sections.map((section: any, index: number) => (
            <section key={section.id} className="mb-8">
              <h2 className="text-xl font-bold mb-3 bg-blue-50 p-2 rounded flex items-center">
                {index + 1}. {section.title}
              </h2>
              <p className="text-slate-700 leading-relaxed mb-2">
                {section.description}
              </p>

              {section.points && (
                <ul className="list-disc pl-5 space-y-1 mb-2">
                  {section.points.map((point: string, i: number) => (
                    <li key={i} className="text-slate-700">
                      {point}
                    </li>
                  ))}
                </ul>
              )}

              {section.note && (
                <p className="font-semibold text-slate-800 mt-2">
                  {section.note}
                </p>
              )}
              {section.footer && (
                <p className="text-slate-700 mt-2">{section.footer}</p>
              )}
            </section>
          ))}
        </>
      )}

      {/* About Us Logic */}
      {type === "about" &&
        data.section?.map((sec: any, index: number) => (
          <section key={index} className="space-y-4">
            <p className="text-slate-700 leading-relaxed">{sec.offering}</p>
            <ul className="list-disc pl-5 space-y-2">
              {sec.services.map((s: string, i: number) => (
                <li key={i} className="text-slate-700">
                  {s}
                </li>
              ))}
            </ul>
            <p className="font-medium text-slate-800">{sec.goal}</p>
            <p className="italic text-slate-600 bg-surface-bg p-3 border-l-4 border-primary">
              {sec.belief}
            </p>
          </section>
        ))}

    </div>
  );
}
