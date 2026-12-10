export interface Province {
  /** INE code, the same one the map uses. */
  code: string;
  name: string;
  /** INE series with its unemployment rate (EPA, table 65349). */
  unemployment: string;
}

/** Series with the unemployment rate of the whole country, in the same table. */
export const SPAIN_UNEMPLOYMENT = "EPA453100";

export const PROVINCES: Province[] = [
  { code: "01", name: "Álava", unemployment: "EPA458948" },
  { code: "02", name: "Albacete", unemployment: "EPA458939" },
  { code: "03", name: "Alicante", unemployment: "EPA458942" },
  { code: "04", name: "Almería", unemployment: "EPA458945" },
  { code: "05", name: "Ávila", unemployment: "EPA458954" },
  { code: "06", name: "Badajoz", unemployment: "EPA458957" },
  { code: "07", name: "Islas Baleares", unemployment: "EPA458960" },
  { code: "08", name: "Barcelona", unemployment: "EPA458963" },
  { code: "09", name: "Burgos", unemployment: "EPA458969" },
  { code: "10", name: "Cáceres", unemployment: "EPA459092" },
  { code: "11", name: "Cádiz", unemployment: "EPA459095" },
  { code: "12", name: "Castellón", unemployment: "EPA459101" },
  { code: "13", name: "Ciudad Real", unemployment: "EPA459104" },
  { code: "14", name: "Córdoba", unemployment: "EPA459107" },
  { code: "15", name: "A Coruña", unemployment: "EPA459110" },
  { code: "16", name: "Cuenca", unemployment: "EPA459113" },
  { code: "17", name: "Girona", unemployment: "EPA459119" },
  { code: "18", name: "Granada", unemployment: "EPA459122" },
  { code: "19", name: "Guadalajara", unemployment: "EPA459125" },
  { code: "20", name: "Gipuzkoa", unemployment: "EPA459116" },
  { code: "21", name: "Huelva", unemployment: "EPA459128" },
  { code: "22", name: "Huesca", unemployment: "EPA459131" },
  { code: "23", name: "Jaén", unemployment: "EPA459134" },
  { code: "24", name: "León", unemployment: "EPA459137" },
  { code: "25", name: "Lleida", unemployment: "EPA459140" },
  { code: "26", name: "La Rioja", unemployment: "EPA459170" },
  { code: "27", name: "Lugo", unemployment: "EPA459143" },
  { code: "28", name: "Madrid", unemployment: "EPA459146" },
  { code: "29", name: "Málaga", unemployment: "EPA459149" },
  { code: "30", name: "Murcia", unemployment: "EPA459152" },
  { code: "31", name: "Navarra", unemployment: "EPA459155" },
  { code: "32", name: "Ourense", unemployment: "EPA459158" },
  { code: "33", name: "Asturias", unemployment: "EPA458951" },
  { code: "34", name: "Palencia", unemployment: "EPA459161" },
  { code: "35", name: "Las Palmas", unemployment: "EPA459164" },
  { code: "36", name: "Pontevedra", unemployment: "EPA459167" },
  { code: "37", name: "Salamanca", unemployment: "EPA459173" },
  { code: "38", name: "Santa Cruz de Tenerife", unemployment: "EPA459176" },
  { code: "39", name: "Cantabria", unemployment: "EPA459098" },
  { code: "40", name: "Segovia", unemployment: "EPA459179" },
  { code: "41", name: "Sevilla", unemployment: "EPA459182" },
  { code: "42", name: "Soria", unemployment: "EPA459185" },
  { code: "43", name: "Tarragona", unemployment: "EPA459188" },
  { code: "44", name: "Teruel", unemployment: "EPA459191" },
  { code: "45", name: "Toledo", unemployment: "EPA459194" },
  { code: "46", name: "Valencia", unemployment: "EPA459197" },
  { code: "47", name: "Valladolid", unemployment: "EPA459200" },
  { code: "48", name: "Bizkaia", unemployment: "EPA458966" },
  { code: "49", name: "Zamora", unemployment: "EPA459203" },
  { code: "50", name: "Zaragoza", unemployment: "EPA459206" },
  { code: "51", name: "Ceuta", unemployment: "EPA459209" },
  { code: "52", name: "Melilla", unemployment: "EPA459212" },
];
