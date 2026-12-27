# GLOSSARY.md

> Shared vocabulary of the project. Use these exact words in code and docs.

| Term | Meaning |
|---|---|
| Business | A company using Dowr. To avoid confusion, the paid tier is always written "Business plan" |
| Member | A user who belongs to a business, with a role |
| Queue | One waiting line with its own numbering |
| Service | What the customer chooses (e.g. Haircut, 20 min). Belongs to one queue |
| Counter | A place or person that serves customers ("Counter 2", "Karim") |
| Ticket | A customer's place in a queue for one day |
| Display code | The number people see: prefix + number, e.g. `A014` |
| Position | Number of waiting tickets ahead, plus one |
| Entry point | A QR code or NFC tag with a short link `/t/:code` |
| Join session | Signed 15-minute permission to join, given by an entry point |
| Walk-in | A ticket added by staff |
| Remote join | Joining before arriving, without scanning (Business plan) |
| Check-in | A remote customer scanning at the door |
| Console | The screen staff use to call customers |
| Display | The TV "Now serving" screen |
| Call | Tell a customer it is their turn (`CALLED`) |
| Arrived | The called customer is at the counter (`SERVING`) |
| Served | The service is finished (`SERVED`) |
| No-show | The called customer did not come (`NO_SHOW`) |
| Expired | Still waiting when the business day ended (`EXPIRED`) |
| Service date | The day of a ticket, in the business timezone |
| Super admin | Dowr's own administrator |
