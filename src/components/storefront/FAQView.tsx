import React, { useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface FAQItem {
  question: string;
  answer: string;
}

const faqs: FAQItem[] = [
  {
    question: "ຮ້ານ ProStore ຕັ້ງຢູ່ໃສ?",
    answer: "ຮ້ານຂອງພວກເຮົາຕັ້ງຢູ່ ນະຄອນຫຼວງວຽງຈັນ, ທ່ານສາມາດເບິ່ງແຜນທີ່ໄດ້ທີ່ Google Maps ໂດຍຄົ້ນຫາຄຳວ່າ 'ProStore Laos'."
  },
  {
    question: "ວິທີການຊຳລະເງິນມີແບບໃດແດ່?",
    answer: "ພວກເຮົາຮອງຮັບການຊຳລະຜ່ານ BCELOne, ໂອນຜ່ານທະນາຄານ, ບັດເຄຣດິດ ແລະ ການຊຳລະປາຍທາງ (COD)."
  },
  {
    question: "ມີການຮັບປະກັນສິນຄ້າບໍ່?",
    answer: "ສິນຄ້າທຸກຊິ້ນມີການຮັບປະກັນ 7 ມື້ ຖ້າຫາກພົບເຫັນຄວາມຜິດພາດຈາກການຜະລິດ ທ່ານສາມາດປ່ຽນໃໝ່ໄດ້ທັນທີ."
  },
  {
    question: "ໃຊ້ເວລາດົນປານໃດໃນການຈັດສົ່ງ?",
    answer: "ສຳລັບພື້ນທີ່ນະຄອນຫຼວງວຽງຈັນ ຈະໃຊ້ເວລາ 1-2 ມື້, ສ່ວນຕ່າງແຂວງຈະໃຊ້ເວລາ 2-4 ມື້."
  },
  {
    question: "ສາມາດສະສົມຄະແນນໄດ້ແນວໃດ?",
    answer: "ທຸກໆການຊື້ 100 ບາດ ທ່ານຈະໄດ້ຮັບ 1 ຄະແນນ ເຊິ່ງສາມາດນຳມາໃຊ້ເປັນສ່ວນຫຼຸດໃນການຊື້ຄັ້ງຕໍ່ໄປໄດ້ (1 ຄະແນນ = 1 ບາດ)."
  }
];

export function FAQView() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section className="py-16 bg-white border-t border-slate-100">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-600 text-xs font-bold uppercase tracking-wider mb-4">
            <HelpCircle className="w-4 h-4" /> ຄຳຖາມທີ່ພົບເລື້ອຍ (FAQ)
          </div>
          <h2 className="text-3xl font-black text-slate-900 mb-4">ຄຳຖາມທີ່ທ່ານອາດສົງໄສ</h2>
          <p className="text-slate-500">ພວກເຮົາໄດ້ລວບລວມຄຳຖາມທີ່ລູກຄ້າມັກຖາມເລື້ອຍໆ ເພື່ອໃຫ້ທ່ານໄດ້ຮັບຂໍ້ມູນທີ່ຊັດເຈນ ແລະ ວ່ອງໄວ.</p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, index) => (
            <div 
              key={index} 
              className={`border rounded-2xl transition-all duration-300 ${
                openIndex === index 
                  ? 'border-indigo-200 bg-indigo-50/30' 
                  : 'border-slate-100 hover:border-slate-200 bg-white'
              }`}
            >
              <button
                onClick={() => setOpenIndex(openIndex === index ? null : index)}
                className="w-full flex items-center justify-between p-5 text-left"
              >
                <span className="font-bold text-slate-900">{faq.question}</span>
                {openIndex === index ? (
                  <ChevronUp className="w-5 h-5 text-indigo-600" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-slate-400" />
                )}
              </button>
              <AnimatePresence>
                {openIndex === index && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="px-5 pb-5 text-slate-600 leading-relaxed border-t border-indigo-100/50 pt-4 mt-1">
                      {faq.answer}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>

        {/* AI Optimization: Structured Data for FAQ */}
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": faqs.map(faq => ({
              "@type": "Question",
              "name": faq.question,
              "acceptedAnswer": {
                "@type": "Answer",
                "text": faq.answer
              }
            }))
          })}
        </script>
      </div>
    </section>
  );
}
