const slots = document.querySelectorAll('.slot-card');
setInterval(() => {
  slots.forEach(slot => {
    const status = Math.random() > 0.5 ? 'available' : 'occupied';
    const icon = slot.querySelector('i');
    const statusText = slot.querySelector('.status');

    if (status === 'available') {
      icon.classList.remove('occupied');
      icon.classList.add('available');
      statusText.textContent = 'Available';
      statusText.classList.remove('occupied');
      statusText.classList.add('available');
    } else {
      icon.classList.remove('available');
      icon.classList.add('occupied');
      statusText.textContent = 'Occupied';
      statusText.classList.remove('available');
      statusText.classList.add('occupied');
    }
  });
}, 3000);