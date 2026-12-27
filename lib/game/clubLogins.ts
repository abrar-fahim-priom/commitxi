import { PERSONAL } from "../identity";

// Who plays where. Clubs are grouped by what people are known for building;
// lib/game/clubs picks eleven from each group.
export const CLUB_LOGINS = {
  leftpad: ["sindresorhus", "tj", "feross", "jdalton", "ljharb", "isaacs", "kentcdodds", "wesbos", "mathiasbynens", "addyosmani", "paulirish", "una", "sdras", "cassidoo", "bradtraversy"],
  wanderers: ["gvanrossum", "mitsuhiko", "tiangolo", "kennethreitz", "willmcgugan", "charliermarsh", "samuelcolvin", "simonw", "asottile", "dabeaz", "jakevdp", "hynek", "pewdiepie-archdaemon", "3b1b"],
  hydration: ["gaearon", "yyx990803", "Rich-Harris", "tannerlinsley", "shadcn", "leerob", "timneutkens", "acdlite", "sebmarkbage", "antfu", "posva", "ryansolid", "developit", "adamwathan", "rauchg", "t3dotgg"],
  gradient: ["karpathy", "fchollet", "soumith", "ggerganov", "hwchase17", "lucidrains", "jph00", "rasbt", "thomwolf", "AUTOMATIC1111", "comfyanonymous", "geohot", "rwightman"],
  kernel: ["torvalds", "gregkh", "antirez", "bellard", "mitchellh", "andrewrk", "rui314", "jart", "brendangregg", "matklad", "dtolnay", "BurntSushi", "steveklabnik", "alexcrichton", "tpope", "bnoordhuis"],
  free: ["dhh", "mojombo", "defunkt", "schacon", "taylorotwell", "fabpot", "matz", "josevalim", "ThePrimeagen", "tenderlove", "JakeWharton", "mrdoob", "mbostock", "evanw", "jarred-sumner", "ry", "junegunn", "jessfraz", "kelseyhightower", "Younesfdj", PERSONAL],
} as const;
