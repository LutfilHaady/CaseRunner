"use client";
import { Modal } from "@/components/ui/Modal";

const FAQ = [
  ["My timer kept running after I closed the tab. Is that a bug?", "No. The timer runs on the server from the moment the case starts. Reopen the test link to resume where you left off with the remaining time."],
  ["Can I change an answer?", "No. Every submission is final. Earlier questions stay visible in the chat history as read-only."],
  ["Can I use a calculator or pen and paper?", "Yes — use a physical calculator or scratch paper. Copying and pasting inside the chat is disabled."],
  ["How do I answer numeric questions?", "Type a number in the answer box. Units such as $M, % or 'k' are understood, e.g. 201.6, 201.6M or $201.6M."],
  ["What happens at the final recommendation?", "You get a few minutes to prepare, then a single 60-second window to say your recommendation out loud. Afterwards, jot down what you said so you can compare it with the model answer in Review mode."],
  ["Something looks stuck.", "Use the refresh icon next to the progress bar, or reload the page. Your progress and timer are saved on the server."],
];

export function SupportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} width={560}>
      <div className="p-6">
        <h2 className="text-lg font-semibold">Support</h2>
        <p className="mt-1 text-[13px] text-gray-500">Frequently asked questions</p>
        <div className="mt-4 divide-y divide-gray-100">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-3">
              <summary className="cursor-pointer list-none text-[14px] font-medium text-cr-ink marker:hidden">
                <span className="mr-2 inline-block text-cr-teal transition group-open:rotate-90">›</span>
                {q}
              </summary>
              <p className="mt-2 pl-5 text-[13px] leading-relaxed text-gray-600">{a}</p>
            </details>
          ))}
        </div>
        <p className="mt-4 text-[12px] text-gray-400">CaseRunner is a personal practice tool. There is no live support team.</p>
      </div>
    </Modal>
  );
}
