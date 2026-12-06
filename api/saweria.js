const express = require('express');
const axios = require('axios');

const app = express();
app.use(express.json());

const MIN_ROBLOX_NOTIF = 10000;
let donationQueue = [];
const processedIds = new Set();

function getTierStyle(amount) {
    if (amount >= 500000) {
        return {
            color: 0xF43F5E,
            label: 'SULTAN SUPPORT',
            badge: '👑'
        };
    }
    if (amount >= 100000) {
        return {
            color: 0xFB923C,
            label: 'TOP SUPPORT',
            badge: '🔥'
        };
    }
    return {
        color: 0xFACC15,
        label: 'SAWERIA SUPPORT',
        badge: '💛'
    };
}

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

        const finalAmount = isNaN(cleanAmount) ? 0 : cleanAmount;
        const donatorName = donationData.donator_name || donationData.sender_name || 'Someone';
        const rawMessage = (donationData.message || '').trim();
        const displayMessage = rawMessage !== '' ? rawMessage : 'Mengirim dukungan via Saweria.';

        if (finalAmount >= MIN_ROBLOX_NOTIF) {
            const newDonation = {
                id: donationId,
                donator_name: donatorName,
                amount: finalAmount,
                message: displayMessage
            };

            donationQueue.push(newDonation);
            if (donationQueue.length > 50) {
                donationQueue.shift();
            }
        }

        if (process.env.DISCORD_WEBHOOK_URL) {
            const tier = getTierStyle(finalAmount);
            const formattedNominal = `Rp ${finalAmount.toLocaleString('id-ID')}`;

            await axios.post(
                process.env.DISCORD_WEBHOOK_URL,
                {
                    embeds: [
                        {
                            author: {
                                name: `${tier.badge}  ${tier.label}`
                            },
                            title: `${donatorName}  •  ${formattedNominal}`,
                            description: `> ${displayMessage.replace(/\n/g, '\n> ')}`,
                            color: tier.color,
                            footer: {
                                text: 'Saweria Live Feed'
                            },
                            timestamp: new Date().toISOString()
                        }
                    ]
                },
                { timeout: 4000 }
            );
        }

        res.status(200).send('OK');
    } catch (error) {
        console.error('Error di server:', error);
        res.status(500).send('Internal Server Error');
    }
});

app.get('/api/saweria', (req, res) => {
    const batch = [...donationQueue];
    donationQueue = [];
    res.json(batch);
});

module.exports = app;
