const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();

// CONFIGURAÇÕES
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
    secret: process.env.SESSION_SECRET || 'segredo-do-projeto',
    resave: false,
    saveUninitialized: false
}));

// CONEXÃO COM MONGODB
mongoose.connect(
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/loja_carros'
)
.then(() => console.log('MongoDB conectado!'))
.catch(err => console.log('Erro MongoDB:', err));

// MODELOS
const Usuario = mongoose.model('Usuario', new mongoose.Schema({
    Nome: { type: String, required: true },
    Login: { type: String, required: true, unique: true },
    Senha: { type: String, required: true }
}));

const Carro = mongoose.model('Carro', new mongoose.Schema({
    Marca: { type: String, required: true },
    Modelo: { type: String, required: true },
    Ano: { type: Number, required: true },
    Qtde_disponivel: { type: Number, required: true, min: 0 }
}));

// VERIFICAÇÃO DE LOGIN
function verificarLogin(req, res, next) {
    if (!req.session.usuario) {
        return res.redirect('/?pagina=login');
    }
    next();
}

// PÁGINA PRINCIPAL
app.get('/', async (req, res) => {
    try {
        const carros = await Carro.find();

        res.render('index', {
            pagina: req.query.pagina || 'projects',
            carros,
            usuario: req.session.usuario || null,
            mensagem: req.query.mensagem || null
        });

    } catch (error) {
        console.log(error);
        res.status(500).send('Erro ao carregar o sistema.');
    }
});

// CADASTRO DE USUÁRIO
app.post('/cadastro', async (req, res) => {
    try {
        const { Nome, Login, Senha } = req.body;

        const existe = await Usuario.findOne({ Login });

        if (existe) {
            return res.redirect('/?pagina=cadastro&mensagem=Login+já+cadastrado');
        }

        const senhaHash = await bcrypt.hash(Senha, 10);

        await Usuario.create({
            Nome,
            Login,
            Senha: senhaHash
        });

        res.redirect('/?pagina=login&mensagem=Cadastro+realizado');

    } catch (error) {
        console.log(error);
        res.status(500).send('Erro ao cadastrar usuário.');
    }
});

// LOGIN
app.post('/login', async (req, res) => {
    try {
        const { Login, Senha } = req.body;

        const usuario = await Usuario.findOne({ Login });

        if (!usuario) {
            return res.redirect('/?pagina=login&mensagem=Dados+incorretos');
        }

        const senhaCorreta = await bcrypt.compare(Senha, usuario.Senha);

        if (!senhaCorreta) {
            return res.redirect('/?pagina=login&mensagem=Dados+incorretos');
        }

        req.session.usuario = {
            id: usuario._id,
            nome: usuario.Nome
        };

        res.redirect('/?pagina=carros');

    } catch (error) {
        console.log(error);
        res.status(500).send('Erro ao realizar login.');
    }
});

// LOGOUT
app.get('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/');
    });
});

// CADASTRAR CARRO
app.post('/cadastrar-carro', verificarLogin, async (req, res) => {
    try {
        const { Marca, Modelo, Ano, Qtde_disponivel } = req.body;

        await Carro.create({
            Marca,
            Modelo,
            Ano: Number(Ano),
            Qtde_disponivel: Number(Qtde_disponivel)
        });

        res.redirect('/?pagina=gerenciar-carros');

    } catch (error) {
        console.log(error);
        res.status(400).send('Erro ao cadastrar carro.');
    }
});

// EDITAR CARRO
app.post('/editar-carro/:id', verificarLogin, async (req, res) => {
    try {
        const { Marca, Modelo, Ano, Qtde_disponivel } = req.body;

        await Carro.findByIdAndUpdate(req.params.id, {
            Marca,
            Modelo,
            Ano: Number(Ano),
            Qtde_disponivel: Number(Qtde_disponivel)
        }, {
            runValidators: true
        });

        res.redirect('/?pagina=gerenciar-carros');

    } catch (error) {
        console.log(error);
        res.status(400).send('Erro ao editar carro.');
    }
});

// EXCLUIR CARRO
app.post('/excluir-carro/:id', verificarLogin, async (req, res) => {
    try {
        await Carro.findByIdAndDelete(req.params.id);

        res.redirect('/?pagina=gerenciar-carros');

    } catch (error) {
        console.log(error);
        res.status(500).send('Erro ao excluir carro.');
    }
});

// VENDER CARRO
app.post('/vender-carro/:id', verificarLogin, async (req, res) => {
    try {
        const carro = await Carro.findOneAndUpdate(
            {
                _id: req.params.id,
                Qtde_disponivel: { $gt: 0 }
            },
            {
                $inc: { Qtde_disponivel: -1 }
            },
            {
                new: true
            }
        );

        if (!carro) {
            return res.redirect('/?pagina=carros&mensagem=Carro+indisponivel');
        }

        res.redirect('/?pagina=carros');

    } catch (error) {
        console.log(error);
        res.status(500).send('Erro ao realizar venda.');
    }
});

// INICIAR SERVIDOR
const PORT = process.env.PORT || 80;

app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
});