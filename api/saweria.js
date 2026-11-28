const express = require('express');
const axios = require('axios');

const app = express();
app.use(express.json());

let latestDonation = null;

app.post('/api/saweria', async (req, res) => {
    try {
        // Log payload untuk debugging di Vercel Logs
        console.log("DEBUG: Menerima payload dari Saweria:", JSON.stringify(req.body, null, 2));

        const donationData = req.body.data || req.body; 
        
        if (!donationData) {
            return res.status(400).send('Payload kosong');
        }

        // Strategi ekstraksi: Coba berbagai kemungkinan nama field nominal
        const rawAmount = donationData.amount_raw || donationData.amount || donationData.value || 0;
        
        // Membersihkan string jika API mengirimkan format seperti "1.000"
        const cleanAmount = typeof rawAmount === 'string' 
            ? parseInt(rawAmount.replace(/[^0-9]/g, ''), 10) 
            : Number(rawAmount);

        latestDonation = {
            id: donationData.id || Date.now().toString(), // Pastikan ada ID unik
            donator_name: donationData.donator_name || donationData.sender_name || "Someone",
            amount: isNaN(cleanAmount) ? 0 : cleanAmount,
            message: donationData.message || "Tanpa pesan."
        };

        // Kirim Notifikasi ke Discord
        if (process.env.DISCORD_WEBHOOK_URL) {
            await axios.post(process.env.DISCORD_WEBHOOK_URL, {
                embeds: [{
                    title: "🎉 Donasi Saweria Baru!",
                    color: 3066993,
                    fields: [
                        { name: "Pengirim", value: latestDonation.donator_name, inline: true },
                        { name: "Nominal", value: `Rp ${latestDonation.amount.toLocaleString('id-ID')}`, inline: true },
                        { name: "Pesan", value: latestDonation.message, inline: false }
                    ],
                    timestamp: new Date()
                }]
            });
        }

        res.status(200).send('OK');
    } catch (error) {
        console.error("DEBUG: Error di server:", error);
        res.status(500).send('Internal Server Error');
    }
});

app.get('/api/saweria', (req, res) => {
    res.json(latestDonation ? [latestDonation] : []);
    if (latestDonation) {
        latestDonation = null;
    }
});

module.exports = app;
