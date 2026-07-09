const config = {
  companyName: 'Lari Moraes',
  accent: '#a855f7'
};

const contactForm = document.getElementById('contact-form');
const contactName = document.getElementById('contact-name');
const contactPhone = document.getElementById('contact-phone');
const contactComplaint = document.getElementById('contact-complaint');
const contactBudget = document.getElementById('contact-budget');
const contactMessage = document.getElementById('contact-message');
const brandElements = document.querySelectorAll('.brand');

brandElements.forEach((el) => {
  el.textContent = config.companyName;
});

document.addEventListener('DOMContentLoaded', () => {
  if (!contactForm) return;

  contactForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = contactName.value.trim();
    const phone = contactPhone.value.trim();
    const complaint = contactComplaint.value.trim();
    const budget = contactBudget.value.trim();

    if (!name || !phone || !complaint || !budget) {
      contactMessage.textContent = 'Por favor, informe nome, telefone, sua queixa e o valor disponível.';
      return;
    }

    const waUrl = createWhatsappLink({ name, phone, complaint, budget });
    contactMessage.textContent = 'Abrindo WhatsApp com sua mensagem...';
    window.open(waUrl, '_blank');
  });
});

function createWhatsappLink({ name, phone, complaint, budget }) {
  const whatsappNumber = '5511952687621';
  const text = `Olá, sou ${name}.\nTelefone: ${phone}.\nQueixa: ${complaint}.\nValor disponível: ${budget}.\nGostaria de atendimento espiritual.`;
  const encoded = encodeURIComponent(text);
  return `https://wa.me/${whatsappNumber}?text=${encoded}`;
}
