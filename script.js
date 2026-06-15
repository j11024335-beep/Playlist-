let musicLibrary = [];
let currentPlaylistSongs = [];
let currentPlayingId = null;
let audio = new Audio();
let currentPlaylistGlobal = []; // lista de ids para navegação
let currentIndex = -1;

let userPlaylists = []; // {id, name, songIds[]}
let favoritesSet = new Set(); // armazena ids de músicas favoritas

// DOM elements
const dashboardView = document.getElementById('dashboard-view');
const libraryView = document.getElementById('library-view');
const playlistsView = document.getElementById('playlists-view');
const favoritesView = document.getElementById('favorites-view');
const navBtns = document.querySelectorAll('.nav-btn');
const pageTitle = document.getElementById('page-title');
const musicGrid = document.getElementById('musicGridContainer');
const searchInput = document.getElementById('searchInput');
const modal = document.getElementById('musicModal');
const musicForm = document.getElementById('musicForm');
const closeModal = document.querySelector('.close-modal');
const openModalBtn = document.getElementById('openModalBtn');
const playerSongName = document.getElementById('playerSongName');
const playerArtistName = document.getElementById('playerArtistName');
const playerCover = document.getElementById('playerCover');
const playPauseBtn = document.getElementById('playPauseBtn');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const progressBar = document.getElementById('progressBar');
const currentTimeSpan = document.getElementById('currentTime');
const durationSpan = document.getElementById('durationTime');
const volumeSlider = document.getElementById('volumeSlider');
const playerFavoriteStar = document.getElementById('playerFavoriteStar');

// helpers
function saveToLocal() {
    localStorage.setItem('wave_musiclib', JSON.stringify(musicLibrary));
    localStorage.setItem('wave_playlists', JSON.stringify(userPlaylists));
    localStorage.setItem('wave_favorites', JSON.stringify([...favoritesSet]));
}
function loadData() {
    const stored = localStorage.getItem('wave_musiclib');
    if(stored) musicLibrary = JSON.parse(stored);
    const storedPl = localStorage.getItem('wave_playlists');
    if(storedPl) userPlaylists = JSON.parse(storedPl);
    const storedFav = localStorage.getItem('wave_favorites');
    if(storedFav) favoritesSet = new Set(JSON.parse(storedFav));
}
loadData();

// renderizar dashboard
function updateDashboard() {
    document.getElementById('total-musicas').innerText = musicLibrary.length;
    document.getElementById('total-playlists').innerText = userPlaylists.length;
    document.getElementById('total-favoritos').innerText = favoritesSet.size;
    const lastThree = [...musicLibrary].reverse().slice(0,5);
    const recentUl = document.getElementById('recent-songs-list');
    recentUl.innerHTML = lastThree.map(m => `<li>${m.name} - ${m.artist}</li>`).join('');
    if(lastThree.length===0) recentUl.innerHTML='<li>Nenhuma música</li>';
    const uniqueGenres = new Set(musicLibrary.map(m=>m.genre).filter(g=>g));
    const uniqueArtists = new Set(musicLibrary.map(m=>m.artist));
    document.getElementById('stat-generos').innerText = uniqueGenres.size;
    document.getElementById('stat-artistas').innerText = uniqueArtists.size;
    document.getElementById('ultimas-add').innerText = lastThree.length ? 'últimas' : '0';
}

// render library com ordenação e pesquisa
let currentSort = 'date'; // name, artist, date
let sortAsc = false;
function renderLibrary() {
    let filtered = musicLibrary.filter(m => 
        m.name.toLowerCase().includes(searchInput.value.toLowerCase()) ||
        m.artist.toLowerCase().includes(searchInput.value.toLowerCase()) ||
        (m.album && m.album.toLowerCase().includes(searchInput.value.toLowerCase()))
    );
    if(currentSort === 'name') filtered.sort((a,b)=> a.name.localeCompare(b.name));
    else if(currentSort === 'artist') filtered.sort((a,b)=> a.artist.localeCompare(b.artist));
    else if(currentSort === 'date') filtered.sort((a,b)=> (b.id||0) - (a.id||0));
    if(sortAsc && currentSort !== 'date') filtered.reverse();
    musicGrid.innerHTML = filtered.map(song => `
        <div class="music-card" data-id="${song.id}">
            <img class="card-cover" src="${song.coverUrl || 'https://placehold.co/300x180/1e1e3a/6c63ff?text=Cover'}" alt="cover">
            <div class="card-info"><h4>${song.name}</h4><p>${song.artist} • ${song.album||'Álbum'}</p><small>${song.genre||'Geral'}</small></div>
            <div class="card-actions">
                <button class="play-song-btn" data-id="${song.id}">▶ Play</button>
                <button class="edit-song-btn" data-id="${song.id}">✏️</button>
                <button class="del-song-btn" data-id="${song.id}">🗑️</button>
                <button class="fav-song-btn" data-id="${song.id}">${favoritesSet.has(song.id) ? '❤️' : '♡'}</button>
            </div>
        </div>
    `).join('');
    attachCardEvents();
}

function attachCardEvents() {
    document.querySelectorAll('.play-song-btn').forEach(btn => btn.addEventListener('click', (e) => { e.stopPropagation(); playSongById(parseInt(btn.dataset.id)); }));
    document.querySelectorAll('.edit-song-btn').forEach(btn => btn.addEventListener('click', (e) => { e.stopPropagation(); openEditModal(parseInt(btn.dataset.id)); }));
    document.querySelectorAll('.del-song-btn').forEach(btn => btn.addEventListener('click', (e) => { e.stopPropagation(); deleteSong(parseInt(btn.dataset.id)); }));
    document.querySelectorAll('.fav-song-btn').forEach(btn => btn.addEventListener('click', (e) => { e.stopPropagation(); toggleFavorite(parseInt(btn.dataset.id)); renderLibrary(); updateDashboard(); renderFavoritesView(); }));
    document.querySelectorAll('.music-card').forEach(card => card.addEventListener('click', (e) => { if(e.target.tagName!=='BUTTON') playSongById(parseInt(card.dataset.id)); }));
}

function deleteSong(id) {
    musicLibrary = musicLibrary.filter(m => m.id !== id);
    favoritesSet.delete(id);
    userPlaylists.forEach(pl => { pl.songIds = pl.songIds.filter(sid => sid !== id); });
    saveToLocal();
    if(currentPlayingId === id) { audio.pause(); currentPlayingId = null; }
    renderLibrary();
    updateDashboard();
    renderPlaylistsView();
    renderFavoritesView();
}
function toggleFavorite(id) {
    if(favoritesSet.has(id)) favoritesSet.delete(id); else favoritesSet.add(id);
    saveToLocal();
    renderLibrary();
    updateDashboard();
    renderFavoritesView();
}
function openEditModal(id) {
    const song = musicLibrary.find(s => s.id === id);
    if(song){
        document.getElementById('modalTitle').innerText = "Editar Música";
        document.getElementById('editId').value = song.id;
        document.getElementById('musicName').value = song.name;
        document.getElementById('artistName').value = song.artist;
        document.getElementById('albumName').value = song.album || '';
        document.getElementById('genre').value = song.genre || '';
        modal.style.display = 'block';
    }
}
function playSongById(id) {
    const song = musicLibrary.find(s=> s.id === id);
    if(!song || !song.audioData) { alert("Arquivo de áudio não disponível"); return; }
    if(currentPlayingId === id && !audio.paused) { audio.pause(); updatePlayPauseUI(); return; }
    audio.src = song.audioData;
    audio.load();
    audio.play().catch(e=>console.log);
    currentPlayingId = id;
    currentPlaylistGlobal = musicLibrary.map(s=>s.id);
    currentIndex = currentPlaylistGlobal.indexOf(id);
    updatePlayerUI(song);
    updatePlayPauseUI();
}
function updatePlayerUI(song) {
    playerSongName.innerText = song.name;
    playerArtistName.innerText = song.artist;
    playerCover.src = song.coverUrl || 'https://placehold.co/50x50/1a1a2e/6c63ff?text=♫';
    playerFavoriteStar.innerText = favoritesSet.has(song.id) ? '❤️' : '☆';
    playerFavoriteStar.onclick = () => { toggleFavorite(song.id); updatePlayerUI(song); renderLibrary(); updateDashboard(); };
}
function updatePlayPauseUI() {
    if(!audio.paused) playPauseBtn.innerHTML = '⏸'; else playPauseBtn.innerHTML = '▶';
}
audio.addEventListener('timeupdate',()=>{ if(audio.duration){ progressBar.value = (audio.currentTime/audio.duration)*100; currentTimeSpan.innerText = formatTime(audio.currentTime); } });
audio.addEventListener('loadedmetadata',()=>{ durationSpan.innerText = formatTime(audio.duration); progressBar.max=100; });
progressBar.addEventListener('input',(e)=>{ audio.currentTime = (e.target.value/100)*audio.duration; });
volumeSlider.addEventListener('input',(e)=>{ audio.volume = e.target.value; });
playPauseBtn.addEventListener('click',()=>{ if(audio.paused && currentPlayingId) audio.play(); else if(!audio.paused) audio.pause(); updatePlayPauseUI(); });
nextBtn.addEventListener('click',()=>{ if(currentPlaylistGlobal.length && currentIndex+1 < currentPlaylistGlobal.length) playSongById(currentPlaylistGlobal[currentIndex+1]); });
prevBtn.addEventListener('click',()=>{ if(currentPlaylistGlobal.length && currentIndex-1 >=0) playSongById(currentPlaylistGlobal[currentIndex-1]); });
function formatTime(sec){ let mins=Math.floor(sec/60); sec=Math.floor(sec%60); return `${mins}:${sec<10?'0'+sec:sec}`; }

// PLAYLISTS
function renderPlaylistsView() {
    const container = document.getElementById('playlistsContainer');
    if(!container) return;
    container.innerHTML = userPlaylists.map(pl => `
        <div class="playlist-card">
            <h3>📀 ${pl.name} <button class="del-playlist" data-id="${pl.id}">🗑️</button></h3>
            <ul class="playlist-songs">${pl.songIds.map(sid=>{ let s = musicLibrary.find(m=>m.id===sid); return s? `<li>${s.name} - ${s.artist} <button class="remove-from-pl" data-pl="${pl.id}" data-sid="${sid}">❌</button></li>`:''; }).join('')}</ul>
            <select class="add-song-select" data-plid="${pl.id}"><option value="">+ Adicionar música</option>${musicLibrary.map(s=>`<option value="${s.id}">${s.name} - ${s.artist}</option>`).join('')}</select>
        </div>
    `).join('');
    document.querySelectorAll('.del-playlist').forEach(btn=>btn.addEventListener('click',(e)=>{ let id=parseInt(btn.dataset.id); userPlaylists=userPlaylists.filter(p=>p.id!==id); saveToLocal(); renderPlaylistsView(); updateDashboard(); }));
    document.querySelectorAll('.add-song-select').forEach(sel=>sel.addEventListener('change',(e)=>{ let plid=parseInt(sel.dataset.plid); let sid=parseInt(sel.value); if(sid){ let pl=userPlaylists.find(p=>p.id===plid); if(pl && !pl.songIds.includes(sid)) pl.songIds.push(sid); saveToLocal(); renderPlaylistsView(); } sel.value=''; }));
    document.querySelectorAll('.remove-from-pl').forEach(btn=>btn.addEventListener('click',(e)=>{ let plid=parseInt(btn.dataset.pl); let sid=parseInt(btn.dataset.sid); let pl=userPlaylists.find(p=>p.id===plid); if(pl) pl.songIds=pl.songIds.filter(id=>id!==sid); saveToLocal(); renderPlaylistsView(); }));
}
document.getElementById('createPlaylistBtn')?.addEventListener('click',()=>{ let name=document.getElementById('newPlaylistName').value.trim(); if(name){ userPlaylists.push({id:Date.now(), name:song, songIds:[]}); saveToLocal(); renderPlaylistsView(); updateDashboard(); document.getElementById('newPlaylistName').value=''; } });

function renderFavoritesView() {
    const favContainer = document.getElementById('favoritesGrid');
    const favSongs = musicLibrary.filter(s=>favoritesSet.has(s.id));
    favContainer.innerHTML = favSongs.map(song=>`<div class="music-card"><img class="card-cover" src="${song.coverUrl||'https://placehold.co/300x180'}" /><div class="card-info"><h4>${song.name}</h4><p>${song.artist}</p></div><div class="card-actions"><button class="play-fav" data-id="${song.id}">▶ Play</button><button class="unfav" data-id="${song.id}">💔 Remover</button></div></div>`).join('');
    document.querySelectorAll('.play-fav').forEach(b=>b.addEventListener('click',(e)=>{ playSongById(parseInt(b.dataset.id)); }));
    document.querySelectorAll('.unfav').forEach(b=>b.addEventListener('click',(e)=>{ toggleFavorite(parseInt(b.dataset.id)); renderFavoritesView(); updateDashboard(); renderLibrary(); }));
}

// FORM modal
musicForm.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const idEdit = document.getElementById('editId').value;
    const name = document.getElementById('musicName').value;
    const artist = document.getElementById('artistName').value;
    const album = document.getElementById('albumName').value;
    const genre = document.getElementById('genre').value;
    const coverFile = document.getElementById('coverFile').files[0];
    const audioFile = document.getElementById('audioFile').files[0];
    let coverUrl = '';
    let audioData = '';
    if(coverFile) coverUrl = await fileToDataURL(coverFile);
    if(audioFile) audioData = await fileToDataURL(audioFile);
    if(idEdit){
        let song = musicLibrary.find(s=>s.id==idEdit);
        if(song){
            song.name = name; song.artist = artist; song.album = album; song.genre = genre;
            if(coverUrl) song.coverUrl = coverUrl;
            if(audioData) song.audioData = audioData;
        }
    } else {
        if(!audioFile) { alert("arquivo MP3 obrigatório"); return; }
        const newSong = { id: Date.now(), name, artist, album, genre, coverUrl: coverUrl || 'https://placehold.co/300x180/1e1e3a/6c63ff?text=No+Cover', audioData };
        musicLibrary.push(newSong);
    }
    saveToLocal();
    modal.style.display = 'none';
    musicForm.reset(); document.getElementById('editId').value = '';
    renderLibrary(); updateDashboard(); renderPlaylistsView(); renderFavoritesView();
});
function fileToDataURL(file) { return new Promise(res=>{ let reader = new FileReader(); reader.onload = e=>res(e.target.result); reader.readAsDataURL(file); }); }
openModalBtn.onclick = ()=>{ document.getElementById('modalTitle').innerText="Cadastrar Música"; document.getElementById('editId').value=""; musicForm.reset(); modal.style.display='block'; };
closeModal.onclick = ()=> modal.style.display='none';
window.onclick = e=>{ if(e.target==modal) modal.style.display='none'; };

// navegação views
function setView(viewId) {
    dashboardView.classList.remove('active'); libraryView.classList.remove('active'); playlistsView.classList.remove('active'); favoritesView.classList.remove('active');
    if(viewId==='dashboard') dashboardView.classList.add('active'), pageTitle.innerText='Dashboard', updateDashboard();
    if(viewId==='library') libraryView.classList.add('active'), pageTitle.innerText='Biblioteca', renderLibrary();
    if(viewId==='playlists') playlistsView.classList.add('active'), pageTitle.innerText='Playlists', renderPlaylistsView();
    if(viewId==='favorites') favoritesView.classList.add('active'), pageTitle.innerText='Favoritos', renderFavoritesView();
    navBtns.forEach(btn=>{ if(btn.dataset.nav===viewId) btn.classList.add('active'); else btn.classList.remove('active'); });
}
navBtns.forEach(btn=>btn.addEventListener('click',()=>setView(btn.dataset.nav)));
searchInput.addEventListener('input', ()=> renderLibrary());
document.querySelectorAll('.sort-btn').forEach(btn=>btn.addEventListener('click',()=>{ currentSort = btn.dataset.sort; sortAsc = !sortAsc; renderLibrary(); }));
setView('dashboard');
renderLibrary();
updateDashboard();
renderPlaylistsView();
renderFavoritesView();
audio.volume = 0.8;