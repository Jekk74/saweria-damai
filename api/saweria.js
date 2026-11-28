const express = require('express');
const axios = require('axios');

const app = express();
app.use(express.json());

let recentDonations = [];
const processedIds = new Set();

app.post('/api/saweria', async (req, res) => {
    res.status(200).send('OK');

    try {
        const payload = req.body.data || req.body;
        if (!payload || !payload.amount) return;

        const donationId = String(payload.id || `${Date.now()}_${payload.donator_name}`);
        if (processedIds.has(donationId)) return;

        processedIds.add(donationId);
        if (processedIds.size > 200) {
            const firstId = processedIds.values().next().value;
            processedIds.delete(firstId);
        }

        const donatorName = payload.donator_name || 'Someone';
        const amount = Number(payload.amount) || 0;
        const message = payload.message || '';

        recentDonations.push({
            id: donationId,
            donator_name: donatorName,
            amount: amount,
            message: message,
            timestamp: Date.now()
        });

        if (recentDonations.length > 50) {
            recentDonations.shift();
        }

        const discordWebhookUrl = process.env.DISCORD_WEBHOOK_URL;
        if (discordWebhookUrl) {
            await axios.post(discordWebhookUrl, {
                embeds: [
                    {
                        title: '💸 Saweria Donation Masuk!',
                        color: 16766720,
                        fields: [
                            { name: 'Donatur', value: donatorName, inline: true },
                            { name: 'Nominal', value: `Rp ${amount.toLocaleString('id-ID')}`, inline: true },
                            { name: 'Pesan', value: message !== '' ? message : '-' }
                        ],
                        timestamp: new Date().toISOString()
                    }
                ]
            });
        }
    } catch (error) {
        console.error('Webhook Error:', error.message);
    }
});

app.get('/api/saweria', (req, res) => {
    const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
    recentDonations = recentDonations.filter(d => d.timestamp > tenMinutesAgo);
    res.status(200).json(recentDonations);
});

module.exports = app;