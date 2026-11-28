const express = require('express');
const axios = require('axios');

const app = express();
app.use(express.json());

let donationQueue = [];
const processedIds = new Set();

app.post('/api/saweria', async (req, res) => {
    try {
        const donationData = req.body.data || req.body;
        if (!donationData) {
            return res.status(400).send('Payload kosong');
        }

        const donationId = String(donationData.id || Date.now());
        if (processedIds.has(donationId)) {
            return res.status(200).send('Duplicate ignored');
        }

        processedIds.add(donationId);
        if (processedIds.size > 200) {
            const firstId = processedIds.values().next().value;
            processedIds.delete(firstId);
        }

        const rawAmount = donationData.amount_raw || donationData.amount || donationData.value || 0;
        const cleanAmount = typeof rawAmount === 'string'
            ? parseInt(rawAmount.replace(/[^0-9]/g, ''), 10)
            : Number(rawAmount);

        const newDonation = {
            id: donationId,
            donator_name: donationData.donator_name || donationData.sender_name || "Someone",
            amount: isNaN(cleanAmount) ? 0 : cleanAmount,
            message: donationData.message || "Tanpa pesan."
        };

        donationQueue.push(newDonation);
        if (donationQueue.length > 50) {
            donationQueue.shift();
        }

        if (process.env.DISCORD_WEBHOOK_URL) {
            await axios.post(process.env.DISCORD_WEBHOOK_URL, {
                embeds: [{
                    title: "🎉 Donasi Saweria Baru!",
                    color: 3066993,
                    fields: [
                        { name: "Pengirim", value: newDonation.donator_name, inline: true },
                        { name: "Nominal", value: `Rp ${newDonation.amount.toLocaleString('id-ID')}`, inline: true },
                        { name: "Pesan", value: newDonation.message, inline: false }
                    ],
                    timestamp: new Date()
                }]
            });
        }

        res.status(200).send('OK');
    } catch (error) {
        console.error("Error di server:", error);
        res.status(500).send('Internal Server Error');
    }
});

app.get('/api/saweria', (req, res) => {
    const batch = [...donationQueue];
    donationQueue = [];
    res.json(batch);
});

module.exports = app;
