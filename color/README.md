
que es el color???

basicamente mi pregunta es que son las ternas (r,g,b) que devuelve un renderer?

como puedo especificar lo que tienen que valer y decidir si mi implementacion es
correcta o no?

que unidades fisicas representan?

en un renderer moderno casi siempre hay un paso de "tonemapping" donde
convertimos las ternas que salen del renderer en colores que aparecen en la
pantalla, pasandolas por una funcion. que se supone que hace esa funcion?

# Primeras ideas

Uno suele tener la idea que cada componente de un color (r,g,b) representa el
grado de activacion de cada uno de los elementos luminicos en una pantalla.
(rayos catodicos, LED, LCD, etc).

Sin embargo hay algo que no toma en cuenta eso, la compresion gamma.

El ojo humano es mucho mas preciso para reconocer la diferencia entre dos grises
oscuros que entre dos grises claros. O sea, si te muestran una serie de tonos de
gris que cada uno es mas brillante que el anterior de forma uniforme (aumenta
linealmente la cantidad de luz emitida), para el ojo humano no se ve para nada
uniforme.

Los grises mas oscuros se ven super distintos, mientras que los mas claros se
ven casi iguales.

Para ofrecer una cobertura mas pareja del rango visible humano, los monitores
aplican algo que se llama compresion gamma.

La idea es que aplican una funcion a los valores de la imagen tal que una gran
parte de los valores representables sean oscuros.

![](img/gamma.png)

![](img/quantized.png)

![](img/gamma-rectangulos.png)

Pero bueno si tomamos en cuenta eso ya esta no? O sea una terna (r,g,b)
significa que el elemento luminico de la pantalla se va a encender con una
intensidad obtenida de aplicar la funcion de compresion gama a cada componente.

Bueno, mas o menos es asi (no realmente pero no esta tan mal). Pero el problema
ya no es que sea verdad o no, sino que esta es una muy mala definicion.

Si definimos lo que significa el output de un renderer en terminos de como
funciona la pantalla, vamos a tener una definicion distinta para cada pantalla.
(porque cada pantalla es un poquito distinta).

Entonces, el truco seria encontrar una definicion que nos permita definir
*COMO SE TIENE QUE VER LA IMAGEN*, independientemente de la pantalla. Es mas,
esto nos permitiria mirar como se ve una imagen en una pantalla y poder decir si
la imagen se esta mostrando correctamente por la pantalla o no!

Para poder lograr esto tenemos que entender que son los colores, un poco de como
funciona la luz, el aparato visual humano y un experimento que se hizo hace casi
100 años.

# Modelo de la luz 1

La luz esta formada por ondas que se mueven en el campo electro magnetico.

Como son ondas podemos pensar en dos propiedades: la longitud de onda y la
amplitud.

La amplitud de una onda de luz se mide en una unidad rara: N/C (Newton sobre
Coulomb). Esta unidad despues nos la vamos a sacar de encima porque no es comoda
de usar ni tiene una interpretacion util para lo que nos interesa en este
documento.

Hay algunas longitudes de onda que el ojo humano percibe. Estas estan entre
400nm y 700nm. No hay nada especial en el humano ni en la definicion del
nanometro que hace que de numeros tan redondos, solo puse los nros con un solo
digito de precision pq es una aproximacion, y aparte varia de persona a persona.

# el ojo humano

el ojo humano es un organo que permite que el humano perciba la luz

tiene en el cuatro tipos de celulas fotosensibles: los bastones, y los conos
cortos, medios y largos.

El principal rol de los bastones es la vision en la oscuridad. Son bastante
sensibles a un rango amplio de longitudes de onda. No son el foco de este doc.

Cada tipo de cono es sensible a ciertas longitudes de onda. Se llaman conos
cortos medios y largos, no porque literalmente sean mas cortos o largos (igual
puede ser, no lo chequie), sino porque son sensibles a longitudes de onda mas
cortas o mas largas.

En particular.

| Celula | centro del rango sensibilidad |
|---|---|
| conos cortos | aprox 420nm |
| conos medios | aprox 550nm |
| conos largos | aprox 620nm |

De este hecho sale la vision a color del humano

Lo que uno percibe como colores son diferencias en los niveles de estimulacion
de los distintos tipos de conos.

Por ejemplo, un color azul significa que se esta estimulando principalmente a
los conos cortos. Un color verde, a los medios. Un color rojo, a los largos.

Notar que tampoco es que cada tipo de cono sea sensible a una longitud de onda
exacta. Por ejemplo, una onda de 495nm va a estimular los conos cortos y medios
en similar medida, lo cual genera la percepcion del color cian.

# Linealidad y tricromacia

bueno basicamente tenemos que cada longitud de onda activa en diferente medida
cada uno de los conos.

si suponemos que estas activaciones son lineales (o sea, que el doble de
amplitud de una onda de luz genera el doble de activacion, y que sumar dos ondas
hace que se sumen las activaciones), entonces tenemos que eligiendo amplitudes
adecuadas de ondas de tres longitudes onda fijas, deberiamos poder formar
cualquier combinacion de estimulo posible.

O sea, consideremos funciones R(l), G(l), B(l). Cada una devuelve la activacion
de los conos largos, medios y cortos, para una onda de longitud de onda l y
amplitud 1.

Entonces si tenemos tres luces de longitudes l1, l2, l3, con cada una podemos
obtener activaciones A1=(R(l1), G(l1), B(l1)), A2=(R(l2), G(l2), B(l2)),
A3=(R(l3), G(l3), B(l3)), respectivamente.

Si los vectores A1, A2, A3 son linealmente independientes, podemos obtener
cualquier posible vector de activacion variando las amplitudes de las ondas.

> Nota: esto no es del todo cierto en la practica porque, aunque el espacio
> tiene dimension 3, y tengamos 3 vectores LI, en la realidad no podemos cubrir
> todo el espacio columna porque no vale usar coeficientes negativos (o sea
> tendriamos que tirar luz negativa que yo por lo menos no se como se hace)

# Modelo CIE RGB

El problema con todo eso es que no se conocen las funciones de activacion de los
conos.

En la decada del 30 unos vagos se juntaron a intentar encontrarla. AL final no
pudieron, pero si pudieron hacer algo parecido y bastante util.

Eligieron tres longitudes de onda mas o menos arbitrarias, pero que estaban
bastante seguros que formarian vectores LI al aplicarles esas hipoteticas
funciones de activacion.

- R: 700,0 nm
- G: 546,1 nm
- B: 435,8 nm

y se dispusieron a calcular, para cada longitud de onda L entre 400 nm y 700 nm
(tomando valores cada 10nm), cuales son los coeficientes que hay que aplicarles
a luces con longitudes de onda (R,G,B), para que se vean iguales a una de
longitud L.

Esto lo hicieron, a mi entender, construyendo luces de cada una de esas
longitudes de onda L (no tengo idea como todavia), y de las longitudes (R,G,B),
y juntando un grupo de gente para que ajuste unas perillas que determinan las
intensidades de las luces RGB, hasta que la combinacion de las tres sea, al
limite de su percepcion, iguales a la luz de longitud L.

O sea, juntaron 20 sujetos de prueba. A cada sujeto le pusieron tres lamparitas
de colores RGB que podian controlar, apuntando a una pantalla blanca. Aparte le
pusieron una luz de longitud de onda L apuntando a otra pantalla. Y le dijeron
al sujeto que ajuste las lamparitas hasta que quede igual.

La idea era agarrar las mediciones de todos los participantes, promediar, y
terminar con algo que vendria a ser como las funciones de activacion, pero
transformadas a la base RGB, en vez de en la base "canonica" de activacion de
los conos.

Lo que se, se toparon con un problema que cuando a los sujetos le pusieron
ciertas longitudes de onda que se perciben como un color cian, se encontraron
con que era imposible de replicar. Como que la mezcla de azul y verde que
lograban era "demasiado rojo" para igualarse a la "verdadera" luz cian.

Para resolver esto apelaron a idea de linealidad.

Agarraron y apuntaron la luz roja a la misma pantalla que la luz cian, y
subieron la intensidad hasta que se igualo el color percibido entre la mezca
(azul-verde) y la mezca (rojo-cian).

O sea, con coeficientes reales positivos (r,g,b), lograron una igualdad:

r\*R + CIAN = g\*G + b\*B

Y con la suposicion de linealidad, pudieron pasar restando el R.

CIAN = -r\*R + g\*G + b\*B

O sea, sus funciones de activacion en la base RGB toman valores negativos para
algunas longitudes de onda. Esto parece un poco raro, pero bueno, desde un
principio sabian que podia pasar.

![funciones de matcheo de colores CIE RGB](img/colormatch.png)

> Resulta que las tres funciones de activacion tienen escalas completamente
> distintas. Aca se muestran reescaladas tal que el area debajo de cada una es
> igual a 1.
>
> Para recuperar las magnitudes originales se debe multiplicar la curva "verde"
> por 1.3751 y la "roja" por 72.0962.

# Modelo CIE XYZ

El espacio CIE RGB no es particularmente amigable para trabajar. En parte porque
colores razonables tienen coeficientes negativos, y en parte porque no ofrece
control individual del color y la luminicencia.

O sea, si subis o bajas cualquiera de las tres componentes el color se ve,
perceptualmente, mas o menos oscuro. No hay una forma conveniente de cambiar el
aspecto "cromatico" de una terna sin cambiar el aspecto "luminico" al mismo
tiempo.

Asique los tipos agarraron y armaron otro espacio que si tiene estas
propiedades.

Representa los colores con ternas (X,Y,Z), y aparte:

- Todos los colores que son longitudes de onda puras (y por convexidad todos los
  colores visibles por los humanos) se expresan con coeficientes no-negativos.
- La componente Y es la luminicencia, el plano XZ maneja la cromaticidad.
- Es una transformacion lineal del espacio CIE RGB. (y por lo tanto del espacio
  canonico de activacion de los conos, ponele)

Y esto le copo a todo el mundo y es lo que usamos normalmente.

# El modelo sRGB

En algun momento en los 90 alguien decidio que es importante tener una
especificacion de como se tienen que ver los colores de las imagenes que se
mandan por internet. Y vino y definio el espacio sRGB.

La mayoria de las imagenes que uno se cruza en el dia a dia tienen sus pixeles
representados en este espacio.

La especificacion tiene dos partes.

Primero, el espacio sRGB lineal, se define como una transformacion lineal del
espacio CIE XYZ.

Bueno en realidad se define por los puntos a los que se proyectan (1,0,0),
(0,1,0), (0,0,1), (1,1,1) al plano xy (del cual no hablamos pero pertenece al
espacio CIE xyY, que se deriva del XYZ), de cual podemos calcular la
transformacion lineal.

Y por otro lado define una curva gamma particular que es aproximadamente
`f(x)=x^2.2` (la curva real se define por partes para evitar que `f'(0)=0`)

# obervaciones

Ya de entrada tenemos que cualquier foto que nos encontramos por ahi (que
probablemente este en sRGB) tiene consigo una especificacion de como tiene que
lucir.

Los monitores tipicos (no HDR), normalmente aspiran a estar calibrados al
espacio sRGB, y lo logran en menor o mayor medida.

Lo siguiente es que si nosotros codeamos un renderer y nos genera un color en un
espacio bien definido, si nuestro monitor espera recibir sRGB, los pasos que
tenemos que hacer son:

- convertir de nuestro espacio a XYZ (transformacion lineal)
- convertir de XYZ a sRGB lineal (otra transformacion lineal)
- aplicar la funcion inversa a la curva gamma sRGB

sin embargo todavia falta un paso importante. Un renderer tipico, devuelve un
color?

# Rendering

En realidad un renderer que esta basado en principios fisicos probablemente
devuelve tres numeritos con interpretacion fisica, de una magnitud llamada
radiancia, que se mide en W/m^2/sr (Watt sobre metro cuadrado sobre estereoradian)

Basicamente un renderer te devuelve por cada pixel la cantidad de energia que
tienen las ondas en cierto rango de longitud de onda, que llegan a la "camara"
simulada.

Entonces como mapeamos de esta cantidad "radiancia" a un color?

Primero tenemos que definir un poco mas explicitamente que es lo que representa
la terna de radiancias que devuelve un renderer.

Una vez hecho eso por suerte podemos usar un poco de fisica, probabilidad, y las
funciones de matching de colores de CIE para obtener un vector de color CIE RGB
para cada una de las componentes de nuestra terna.

O sea, vamos a ver que para pasar de nuestra terna a un espacio de colores
razonable como CIE XYZ alcanza con una transformacion lineal, que incluso tiene
una buena motivacion fisica.

Y vamos a ver que si modelamos razonablemente, para convertir de nuestro espacio
de color fisico al sRGB lineal, nos queda casi casi una identidad por una
constante. Por esta razon al final termina siendo conveniente abandonar un poco
la correcion fisica para que nos quede exactamente un producto por una constante
(o tomar un modelo super especifico que hace que sea cierto)

# Radiometria vs fotometria vs colorimetria

Si hacemos PBR tenemos que asignar un modelo fisico a que significan los tres
numeritos que devuelve nuestro renderer.

En la teoria esta bastante establecido que cada uno representa una cantidad de
radiancia, que es basicamente una unidad de potencia (energia sobre tiempo).

Integrando por el tiempo de exposicion de la camara o el ojo del observador, es
una cantidad de energia.

Pero, la energia de que?

Bueno de una onda electromagnetica.

Pero una onda electromagnetica tiene que tener una amplitud y una longitud de
onda.

Y nadie dijo que tiene que ser una onda pura de una sola longitud de onda.

Realmente la energia puede estar distribuida entre un continuo de longitudes de
onda, siguiendo alguna *distribucion de potencia espectral* (SPD). Esta funcion
tiene unidades de W/nm.

Al representar la radiancia espectral con solo tres valores, lo que estamos
diciendo implicitamente es que cada uno de estos valores es un coeficiente que
se le debe aplicar a toda la curva.

Para lograr una representacion fisica, el numero se tiene que interpretar como
la integral de esta SPD, posiblemente multiplicada por alguna funcion de
ventana.

Es estandar en un renderer multiplicar los valores RGB de una luz con los
valores RGB del color de una superficie.

Al hacer esto estamos aproximando la misma operacion pero entre el SPD de la luz
y una funcion de absorcion espectral (i.e. dependiente de la longitud de onda)
propia del material.

O sea estamos aproximando la integral del producto de dos funciones con el
producto de sus integrales.

Esto esta mal pero no tan mal. En la practica funciona bien excepto casos
patologicos.

----

resumiendo, los numeritos (r,g,b) que devuelve nuestro renderer en realidad son
coeficientes por los que se multiplican tres SPD correspondientes a colores
"primarios". Estas tres SPD las podemos elegir nosotros. Llamemoslas Pr, Pg, Pb.

Finalmente, la interpretacion es que cada pixel tiene una SPD que es combinacion
lineal de las tres de los colores primarios.

Para convertir esto a un color que podamos mostrar en la pantalla necesitamos
llevarlo a un espacio de color conocido.

Dado un pixel podemos hacer lo siguiente:

agarras la SPD (S(l) = r * Pr(l) + g * Pg(l) + b * Pb(l))
agarras las tres funciones de color matching CIE RGB (Mr(l), Mg(l), Mb(l))
calculas la terna (R,G,B) correspondiente al color en CIE RGB a la SPD integrando:

- R = integral en [400, 700] de (Mr(l) * (r * Pr(l) + g * Pg(l) + b * Pb(l)) dl)
- G = integral en [400, 700] de (Mg(l) * (r * Pr(l) + g * Pg(l) + b * Pb(l)) dl)
- B = integral en [400, 700] de (Mb(l) * (r * Pr(l) + g * Pg(l) + b * Pb(l)) dl)

Y la buena observacion es que podemos definir:

- Crr = integral en [400, 700] de Mr(l) * Pr(l)
- Crg = integral en [400, 700] de Mr(l) * Pg(l)
- Crb = integral en [400, 700] de Mr(l) * Pb(l)
- Cgr = integral en [400, 700] de Mg(l) * Pr(l)
- Cgg = integral en [400, 700] de Mg(l) * Pg(l)
- Cgb = integral en [400, 700] de Mg(l) * Pb(l)
- Cbr = integral en [400, 700] de Mb(l) * Pr(l)
- Cbg = integral en [400, 700] de Mb(l) * Pg(l)
- Cbb = integral en [400, 700] de Mb(l) * Pb(l)

Y por linealidad de la integral:

- R = Crr * r + Crg * g + Crb * b
- G = Cgr * r + Cgg * g + Cgb * b
- B = Cbr * r + Cbg * g + Cbb * b

O sea, a cada pixel se le aplica una transformacion lineal y listo :o

Tipo literalmente precalculas esas nueve integrales numericamente un jueves
cualquiera a la tarde, te guardas los 9 numeritos en un archivo y despues usas
los numeritos cuando quieras.

---

El siguiente paso en tu renderizado seria convertir a un espacio que acepte tu
monitor o formato de archivo en el que guardas el resultado. O sea, a sRGB.

Una vez que ya tenes tus colores en CIE RGB, pasar a sRGB lineal (tambien
conocido como Rec.709) es otra transformacion lineal.

Como las transformaciones lineales se pueden guardar en matrices y la
composicion te da otra transformacion lineal, probablemente te conviene guardar
directo la transformacion de tu espacio falopa rgb casero a sRGB.

Es mas, el truco maestro en realidad es definir tu modelo fisico (en particular
las funciones Pr, Pg, Pb), tal que la transformacion a sRGB sea la identidad.

Hay literalmente infinitas maneras de construir definiciones de (Pr, Pg, Pb) con
esta propiedad. Pero realmente no hace falta porque total no se usan para hacer
las cuentas. O sea, literalmente en ningun momento del proceso de renderizado
necesitas usar las funciones estas. Asique podes dejarlo abstracto tipo "sean
Pr, Pg, Pb tales que la transformacion a sRGB es la identidad" y punto.
