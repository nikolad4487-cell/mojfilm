import Legal from "../Legal";
import { pageMetadata } from "../../lib/metadata";
export const metadata = pageMetadata(
  "/preporuke/",
  "Preporuke i recenzije | MojFilm.hr",
  "Tri osvrta bez otkrivanja raspleta. Odaberi između Narnije, Doktora Strangea i Heartstoppera.",
);
export default function Page() {
  return (
    <Legal title="Preporuke i recenzije" legal={false}>
      <p>
        Što ti se večeras gleda? Izaberi priču prema raspoloženju. U ova tri
        osvrta ostavljamo rasplete za gledanje.
      </p>
      <div className="reading-list">
        <a href="#narnija">Obiteljska pustolovina</a>
        <a href="#strange">Fantastična akcija</a>
        <a href="#heartstopper">Priča o odrastanju</a>
      </div>
      <article id="narnija">
        <small>Film · 2005.</small>
        <h2>Narnija – Lav, Vještica i ormar</h2>
        <p>
          Najbolji zvučni efekt u Narniji mogao bi biti škripanje snijega pod
          Lucynim nogama. Trenutak ranije oko nje su visjeli kaputi. Prijelaz iz
          jedne teksture u drugu dovoljan je da zajedno s njom počnemo
          istraživati svijet iza ormara.
        </p>
        <p>
          Film je najzanimljiviji dok četvero djece pokušava odlučiti kome
          vjerovati. Edmundova ljubomora ponekad je uvjerljivija prijetnja od
          čitave vojske Bijele Vještice. Kad završnica proširi kadar na bojno
          polje, malo se izgubi ona prisnost prvog susreta pod svjetiljkom.
        </p>
        <p>
          Odaberi ga za zajedničko gledanje ako volite bajke s ozbiljnim
          ulozima. Za mlađe gledatelje prizori prijetnje i borbe mogu biti
          zastrašujući.
        </p>
      </article>
      <article id="strange">
        <small>Film · 2016.</small>
        <h2>Doktor Strange</h2>
        <p>
          Stephen Strange navikao je vjerovati svojim rukama. Zato vrijedi
          pratiti kako se u filmu mijenja značenje jedne precizne kretnje
          prstiju. U operacijskoj dvorani ona pokazuje koliko je kirurg siguran
          u sebe. Dok uči čarolije, ista vrsta preciznosti otkriva koliko teško
          podnosi početničke pogreške.
        </p>
        <p>
          U akcijskim scenama čitavi se gradski blokovi okreću poput kazaljki.
          Najzabavniji su trenuci u kojima se još može pratiti kamo junaci
          moraju stići, čak i kad pločnik postane zid. Kad se kadar prepuni
          efektima, lako je izgubiti taj osjećaj smjera.
        </p>
        <p>
          Preporuka za večer kad želiš vizualnu zagonetku uz akciju. Ako prvi
          put ulaziš u Marvelov svijet, priču o Strangeovu učenju možeš pratiti
          i bez prethodnih filmova.
        </p>
      </article>
      <article id="heartstopper">
        <small>Serija · 2022.</small>
        <h2>Heartstopper</h2>
        <p>
          Koliko napetosti stane u tri točkice dok netko piše poruku?
          Heartstopper dobro poznaje onih nekoliko sekundi u kojima pošiljatelj
          već žali zbog izbora riječi, a primatelj još smišlja odgovor.
        </p>
        <p>
          Crtani listići i sitne iskre prenose dio jezika stripa na ekran.
          Ponekad podcrtaju osjećaj koji smo već pročitali na licima Nicka i
          Charlieja. Puno su zanimljiviji kad iznenada prekinu sasvim običan
          školski dan i pokažu koliko je jednom od njih važan naizgled
          beznačajan dodir.
        </p>
        <p>
          Odaberi ovu seriju ako voliš kratke epizode i odnose koji se grade
          polako. Iza vedrih boja otvaraju se i teške teme poput vršnjačkog
          nasilja i mentalnog zdravlja.
        </p>
      </article>
    </Legal>
  );
}
