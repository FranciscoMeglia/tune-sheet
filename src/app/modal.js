import { $ } from './dom.js';

/**
 * Shows the app's modal and resolves to true (confirm) or false (cancel, Escape, backdrop click).
 *
 * @param {object} options
 * @param {string} options.title
 * @param {string} options.text
 * @param {string} options.confirmLabel
 * @param {boolean} [options.alert=false]  Single button, no cancel.
 * @returns {Promise<boolean>}
 */
export function confirmDialog({ title, text, confirmLabel, alert = false }) {
  const modal = $('#modal');
  const confirmButton = $('#modal-ok');
  $('#modal-title').textContent = title;
  $('#modal-text').textContent = text;
  $('#modal [data-answer="no"]').hidden = alert;
  confirmButton.textContent = confirmLabel;
  modal.classList.add('on');
  confirmButton.focus();

  return new Promise((resolve) => {
    const close = (answer) => {
      modal.classList.remove('on');
      modal.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
      resolve(answer);
    };
    const onClick = (e) => {
      const button = e.target.closest('[data-answer]');
      if (button) close(button.dataset.answer === 'yes');
      else if (e.target === modal) close(false); // backdrop
    };
    const onKey = (e) => e.key === 'Escape' && close(false);
    modal.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
  });
}
