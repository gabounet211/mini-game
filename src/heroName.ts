import type { Nation } from "./nation"

export const heroNames: Record<Nation, string[]> = {
    soh: [
        "Gauvain", "Anselm", "Armand", "Baudric", "Cedric", "Colwin", "Edmond", "Everard", "Gareth", "Geoffrey",
        "Godric", "Hadrian", "Lambert", "Lionel", "Osric", "Perrin", "Roland", "Tristan", "Warin", "Yvain",
        "Adeline", "Aveline", "Blanche", "Cecily", "Edith", "Eleanor", "Elise", "Emmeline", "Giselle", "Heloise",
        "Isolde", "Jehanne", "Mabel", "Maelle", "Margery", "Matilda", "Odile", "Rosalind", "Sabine", "Ysolt",
    ],
    alpheim: [
        "Aelar", "Aerin", "Baldur", "Brokk", "Caelen", "Durin", "Eirik", "Faelan", "Halvar", "Ivarr",
        "Kaelis", "Lorcan", "Oswin", "Rurik", "Sindri", "Soren", "Taliesin", "Thalion", "Thrain", "Torvald",
        "Aislinn", "Arwyn", "Astrid", "Brynja", "Ceridwen", "Dagny", "Eilis", "Eira", "Freydis", "Hilda",
        "Idunn", "Liriel", "Maren", "Nerys", "Niamh", "Runa", "Sigrid", "Sylwen", "Thora", "Ylva",
    ],
    empire: [
        "Adriano", "Bastian", "Brutus", "Cassio", "Corvin", "Dario", "Dante", "Duccio", "Fausto", "Galeo",
        "Lucio", "Magnus", "Nero", "Octavio", "Renzo", "Rocco", "Severin", "Silvio", "Tiber", "Varro",
        "Alessa", "Aurelia", "Bianca", "Carmina", "Claudia", "Delia", "Drusilla", "Fiora", "Flavia", "Ginevra",
        "Ilaria", "Livia", "Lucrezia", "Marcella", "Domitia", "Renata", "Serena", "Valeria", "Vesna", "Zita",
    ],
    goldenCounts: [
        "Anton", "Beat", "Casimir", "Dietrich", "Emil", "Florin", "Gaspard", "Hannes", "Joris", "Kaspar",
        "Konrad", "Leopold", "Lorenz", "Matthis", "Moritz", "Otto", "Reto", "Ruprecht", "Ulrich", "Urs",
        "Adela", "Annika", "Beatrix", "Clara", "Dorothea", "Elsbeth", "Frieda", "Greta", "Heidrun", "Ida",
        "Johanna", "Katrin", "Leonie", "Liesl", "Nadja", "Ottilie", "Petra", "Regula", "Ursina", "Verena",
    ],
    wasteland: [
        "Bram", "Dagan", "Harrok", "Skarn", "Torgan",
        "Ashka", "Kessa", "Nazra", "Ragna", "Yeska",
    ],
}

export function randomHeroName(nation: Nation, taken: (string | undefined)[] = [], random = Math.random) {
    const free = heroNames[nation].filter(name => !taken.includes(name))
    const choices = free.length ? free : heroNames[nation]
    return choices[Math.floor(random() * choices.length)]
}

export function takenNames(save: { roster: { name?: string }[], memorial: { name: string }[] }) {
    return [...save.roster, ...save.memorial].map(hero => hero.name)
}

export function fullName(hero: { name?: string, nickname?: string }) {
    return hero.name && hero.nickname ? hero.name + ' ' + hero.nickname : hero.name
}

export function nameWithClass(name: string | undefined, className: string) {
    return name ? name + ' · ' + className : className
}
