# PumpTurn: Fair Irrigation Scheduler

A front-end demo for farmers who share one pump. PumpTurn shares pump time fairly by acreage, pauses and moves the schedule live during power cuts, gives back missed hours as credit in the next cycle, and lets the village decide everything by vote, with no admin.

- `index.html`: public landing page with login and sign-up (demo phone + OTP, no SMS is sent)
- `app/`: the farmer app (Home, Map, Schedule, Community, Me, History, Fields, Swaps, Village, Weather, Ask for water, Power cut, voice)

All data is demo data saved in the browser (localStorage). Use **Me → Demo tools → Reset demo data** to start again.

Run locally: `python -m http.server 5500` and open http://localhost:5500.
or open https://ippilichinmayi.github.io/pumpturn/
